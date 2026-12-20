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

const GLOBAL_DISPATCHER = Symbol.for("undici.globalDispatcher.2");
const LEGACY_GLOBAL_DISPATCHER = Symbol.for("undici.globalDispatcher.1");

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
 * response.
 *
 * Each request still goes through the global dispatcher `fetch` would have
 * used, such as a proxy agent, in the protocol `fetch` speaks to it.
 */
export function withUploadIdleTimeout(
	fetchImpl: typeof globalThis.fetch
): typeof globalThis.fetch {
	const dispatcher = {
		// fetch passes a mock dispatcher, such as undici's MockAgent, the
		// original body so it can match on it.
		get isMockActive(): boolean {
			const slots = globalThis as Record<symbol, { isMockActive?: unknown }>;
			return Boolean(
				slots[GLOBAL_DISPATCHER]?.isMockActive ||
				slots[LEGACY_GLOBAL_DISPATCHER]?.isMockActive
			);
		},
		dispatch(options: Dispatcher.DispatchOptions, handler: object): boolean {
			const global = globalDispatcherFor(handler);
			// fetch streams every request body as an async iterable. Anything
			// else keeps undici's own headers timeout.
			if (!isAsyncIterable(options.body)) {
				return global.dispatch(options, handler as Dispatcher.DispatchHandler);
			}
			const deadline = new IdleDeadline();
			return global.dispatch(
				{
					...options,
					// undici accepts any async iterable body; its types list fewer.
					body: deadline.track(
						options.body
					) as unknown as Dispatcher.DispatchOptions["body"],
					headersTimeout: 0,
				},
				deadline.watch(handler) as Dispatcher.DispatchHandler
			);
		},
	};
	return (input, init) =>
		fetchImpl(input, { ...init, dispatcher } as RequestInit);
}

/**
 * The global dispatcher Node's `fetch` uses: undici 8 and later keep it under
 * a new symbol and pass handlers with `onRequestStart`; earlier versions keep
 * it under the legacy symbol and pass legacy handlers.
 */
function globalDispatcherFor(handler: object): Dispatcher {
	const key =
		"onRequestStart" in handler ? GLOBAL_DISPATCHER : LEGACY_GLOBAL_DISPATCHER;
	const global = (globalThis as Record<symbol, Dispatcher | undefined>)[key];
	if (!global) {
		throw new Error("fetch has no global dispatcher to send the upload with");
	}
	return global;
}

function isAsyncIterable(value: unknown): value is AsyncIterable<unknown> {
	return (
		typeof value === "object" && value !== null && Symbol.asyncIterator in value
	);
}

/** The error undici gives when its own `headersTimeout` passes. */
function headersTimeoutError(): Error {
	return Object.assign(new Error("Headers Timeout Error"), {
		name: "HeadersTimeoutError",
		code: "UND_ERR_HEADERS_TIMEOUT",
	});
}

/**
 * Aborts a request that goes {@link UPLOAD_IDLE_TIMEOUT_MS} without undici
 * taking more of its body, or, once the body is all sent, without the final
 * response starting.
 */
class IdleDeadline {
	#abort: ((reason: Error) => void) | undefined;
	#timer: NodeJS.Timeout | undefined;
	#stopped = false;

	#start(abort: (reason: Error) => void): void {
		this.#abort = abort;
		this.#restart();
	}

	#restart(): void {
		if (this.#stopped) {
			return;
		}
		clearTimeout(this.#timer);
		this.#timer = setTimeout(
			() => this.#abort?.(headersTimeoutError()),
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

	/**
	 * Wrap `handler`, of either undici handler protocol, to start the deadline
	 * with the request and end it with the wait for the response. Its methods
	 * stay the same, so undici still sees which protocol it speaks.
	 */
	watch(handler: object): object {
		const interceptors: Record<
			string,
			(
				method: (...args: unknown[]) => unknown
			) => (...args: unknown[]) => unknown
		> = {
			// Current protocol: (controller, ...).
			onRequestStart:
				(method) =>
				(controller, ...rest) => {
					this.#start((reason) =>
						(controller as Dispatcher.DispatchController).abort(reason)
					);
					return method(controller, ...rest);
				},
			onResponseStart:
				(method) =>
				(controller, statusCode, ...rest) => {
					this.#stopOnFinalStatus(statusCode);
					return method(controller, statusCode, ...rest);
				},
			// Legacy protocol.
			onConnect:
				(method) =>
				(abort, ...rest) => {
					this.#start(abort as (reason: Error) => void);
					return method(abort, ...rest);
				},
			onHeaders:
				(method) =>
				(statusCode, ...rest) => {
					this.#stopOnFinalStatus(statusCode);
					return method(statusCode, ...rest);
				},
		};
		for (const name of [
			"onRequestUpgrade",
			"onResponseEnd",
			"onResponseError",
			"onUpgrade",
			"onComplete",
			"onError",
		]) {
			interceptors[name] =
				(method) =>
				(...args) => {
					this.#stop();
					return method(...args);
				};
		}
		return new Proxy(handler, {
			get(target, property) {
				const value: unknown = (target as Record<PropertyKey, unknown>)[
					property
				];
				if (typeof value !== "function") {
					return value;
				}
				const method = (value as (...args: unknown[]) => unknown).bind(target);
				const intercept =
					typeof property === "string" ? interceptors[property] : undefined;
				return intercept ? intercept(method) : method;
			},
		});
	}

	#stopOnFinalStatus(statusCode: unknown): void {
		// Interim 1xx responses don't end the wait for the final one.
		if (typeof statusCode === "number" && statusCode >= 200) {
			this.#stop();
		}
	}
}
