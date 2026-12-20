import type { Dispatcher } from "undici";

export function isUploadBody(body: unknown): boolean {
	return (
		body instanceof FormData ||
		body instanceof Blob ||
		body instanceof ArrayBuffer ||
		ArrayBuffer.isView(body) ||
		body instanceof ReadableStream
	);
}

/**
 * How long an upload may go without sending any more of its body, or, once
 * it is all sent, without its response starting: undici's default
 * `headersTimeout`.
 */
export const UPLOAD_IDLE_TIMEOUT_MS = 300_000;

/**
 * Larger body chunks are handed to undici in slices of this size, so that
 * undici asks for more of the body as each slice is sent: fetch may pass a
 * whole buffer as a single chunk.
 */
const UPLOAD_SLICE_BYTES = 64 * 1024;

/**
 * Wrap Node's global `fetch` so an upload fails only once it stops making
 * progress, not once it has run for 300 s.
 *
 * Undici's default `headersTimeout` (300 s) counts from the start of the
 * request. A server that answers an upload only once it has read the whole
 * body therefore fails any upload that takes longer than that to send,
 * however steadily it flows. This turns that timeout off and applies the same
 * deadline to inactivity instead: it restarts whenever undici takes more of
 * the body, and once the body is all sent, it bounds the wait for the
 * response. The request still goes through the global dispatcher, keeping
 * its connections and settings.
 */
export function withUploadIdleTimeout(
	fetchImpl: typeof globalThis.fetch
): typeof globalThis.fetch {
	return async (input, init) => {
		// Loaded on first upload to keep undici off the startup path.
		const { Dispatcher1Wrapper, errors, getGlobalDispatcher } =
			await import("undici");
		const dispatcher = {
			dispatch: (
				options: Dispatcher.DispatchOptions,
				handler: Dispatcher.DispatchHandler
			) => {
				const global = getGlobalDispatcher();
				// fetch streams every request body as an async iterable. Anything
				// else keeps undici's own headers timeout.
				if (!isAsyncIterable(options.body)) {
					return global.dispatch(options, handler);
				}
				const deadline = new IdleDeadline(
					() => new errors.HeadersTimeoutError()
				);
				return global.dispatch(
					{
						...options,
						// undici accepts any async iterable body; its types list fewer.
						body: deadline.track(
							options.body
						) as unknown as Dispatcher.DispatchOptions["body"],
						headersTimeout: 0,
					},
					deadline.wrap(handler)
				);
			},
		} as Dispatcher;
		// Node's built-in fetch may use the legacy dispatcher protocol; the
		// wrapper accepts handlers of either protocol, as undici's own global
		// dispatcher does.
		const requestInit = {
			...init,
			dispatcher: new Dispatcher1Wrapper(dispatcher),
		} as RequestInit;
		return fetchImpl(input, requestInit);
	};
}

function isAsyncIterable(value: unknown): value is AsyncIterable<unknown> {
	return (
		typeof value === "object" && value !== null && Symbol.asyncIterator in value
	);
}

/**
 * Aborts a request that goes {@link UPLOAD_IDLE_TIMEOUT_MS} without undici
 * taking more of its body, or, once the body is all sent, without the final
 * response starting.
 */
class IdleDeadline {
	readonly #timeoutError: () => Error;
	#controller: Dispatcher.DispatchController | undefined;
	#timer: NodeJS.Timeout | undefined;
	#stopped = false;

	constructor(timeoutError: () => Error) {
		this.#timeoutError = timeoutError;
	}

	#restart(): void {
		if (this.#stopped) {
			return;
		}
		clearTimeout(this.#timer);
		this.#timer = setTimeout(
			() => this.#controller?.abort(this.#timeoutError()),
			UPLOAD_IDLE_TIMEOUT_MS
		);
	}

	#stop(): void {
		this.#stopped = true;
		clearTimeout(this.#timer);
	}

	/**
	 * Pass `body` through in slices, restarting the deadline each time undici
	 * asks for more of it, which it does once the socket has taken the last.
	 */
	async *track(body: AsyncIterable<unknown>): AsyncGenerator<unknown> {
		for await (const chunk of body) {
			if (!ArrayBuffer.isView(chunk)) {
				this.#restart();
				yield chunk;
				continue;
			}
			const bytes = new Uint8Array(
				chunk.buffer,
				chunk.byteOffset,
				chunk.byteLength
			);
			for (
				let offset = 0;
				offset < bytes.byteLength;
				offset += UPLOAD_SLICE_BYTES
			) {
				this.#restart();
				yield bytes.subarray(offset, offset + UPLOAD_SLICE_BYTES);
			}
		}
		this.#restart();
	}

	/** Forward every event to `handler`, ending the deadline with the wait. */
	wrap(handler: Dispatcher.DispatchHandler): Dispatcher.DispatchHandler {
		return {
			onRequestStart: (controller, context) => {
				this.#controller = controller;
				this.#restart();
				handler.onRequestStart?.(controller, context);
			},
			onRequestUpgrade: (controller, statusCode, headers, socket) => {
				this.#stop();
				handler.onRequestUpgrade?.(controller, statusCode, headers, socket);
			},
			onBodySent: (chunk) => {
				handler.onBodySent?.(chunk);
			},
			onRequestSent: () => {
				handler.onRequestSent?.();
			},
			onResponseStart: (controller, statusCode, headers, statusMessage) => {
				// Interim 1xx responses don't end the wait for the final one.
				if (statusCode >= 200) {
					this.#stop();
				}
				handler.onResponseStart?.(
					controller,
					statusCode,
					headers,
					statusMessage
				);
			},
			onResponseData: (controller, chunk) => {
				handler.onResponseData?.(controller, chunk);
			},
			onResponseEnd: (controller, trailers) => {
				this.#stop();
				handler.onResponseEnd?.(controller, trailers);
			},
			onResponseError: (controller, error) => {
				this.#stop();
				handler.onResponseError?.(controller, error);
			},
		};
	}
}
