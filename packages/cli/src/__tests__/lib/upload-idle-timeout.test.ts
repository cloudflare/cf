import { createServer } from "node:http";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import {
	UPLOAD_IDLE_TIMEOUT_MS,
	withUploadIdleTimeout,
} from "../../lib/api-upload.js";
import { createCloudflareClientWithToken, requestApi } from "../../lib/auth.js";
import type { IncomingMessage, Server } from "node:http";

// More than loopback socket buffers hold, so an upload this size can't
// finish while the server isn't reading.
const LARGE_BODY_SIZE = 64 * 1024 * 1024;

const FAKE_TIMERS: Parameters<typeof vi.useFakeTimers>[0] = {
	toFake: [
		"setTimeout",
		"clearTimeout",
		"setInterval",
		"clearInterval",
		"Date",
	],
};

type Outcome = { settled?: { value: unknown } | { error: unknown } };

function settle(promise: Promise<unknown>): Outcome {
	const outcome: Outcome = {};
	promise.then(
		(value) => {
			outcome.settled = { value };
		},
		(error: unknown) => {
			outcome.settled = { error };
		}
	);
	return outcome;
}

/**
 * Expect the upload to fail with a headers timeout once it has made no
 * progress for the idle limit, and not before. A client still fills socket
 * buffers for a moment after the server stops reading, so its last progress
 * may come a little after the time this is called at.
 */
async function expectIdleTimeout(outcome: Outcome): Promise<void> {
	await vi.advanceTimersByTimeAsync(UPLOAD_IDLE_TIMEOUT_MS - 1_000);
	expect(outcome.settled).toBeUndefined();

	for (let i = 0; i < 10 && outcome.settled === undefined; i++) {
		await vi.advanceTimersByTimeAsync(UPLOAD_IDLE_TIMEOUT_MS);
	}
	await vi.waitFor(() => expect(outcome.settled).toBeDefined());
	expect(outcome.settled).toMatchObject({
		error: {
			message: "Request failed: fetch failed",
			cause: { cause: { code: "UND_ERR_HEADERS_TIMEOUT" } },
		},
	});
}

describe("upload idle timeout", () => {
	let server: Server | undefined;

	afterEach(async () => {
		vi.useRealTimers();
		if (server) {
			server.closeAllConnections();
			await new Promise<void>((resolve) => {
				server?.close(() => resolve());
			});
			server = undefined;
		}
	});

	async function upload(
		onRequest: (request: IncomingMessage) => void,
		bodySize: number
	): Promise<Outcome> {
		server = createServer(onRequest);
		await new Promise<void>((resolve) => {
			server?.listen(0, "127.0.0.1", () => resolve());
		});
		const address = server.address();
		if (address === null || typeof address === "string") {
			throw new Error("Expected a TCP address");
		}
		const client = createCloudflareClientWithToken({
			apiToken: "dummy-token",
			baseURL: `http://127.0.0.1:${address.port}/client/v4`,
		});
		vi.useFakeTimers(FAKE_TIMERS);
		return settle(
			requestApi(client, "PUT", "/objects/idle", {
				body: new Blob([new Uint8Array(bodySize)]),
				headers: { "Content-Type": "application/octet-stream" },
			})
		);
	}

	it("still sends multipart uploads whole", async () => {
		let received: { contentType?: string; body: string } | undefined;
		server = createServer((request, response) => {
			const chunks: Buffer[] = [];
			request.on("data", (chunk: Buffer) => chunks.push(chunk));
			request.on("end", () => {
				received = {
					contentType: request.headers["content-type"],
					body: Buffer.concat(chunks).toString("latin1"),
				};
				response.writeHead(200, { "content-type": "application/json" });
				response.end(JSON.stringify({ success: true, result: { ok: true } }));
			});
		});
		await new Promise<void>((resolve) => {
			server?.listen(0, "127.0.0.1", () => resolve());
		});
		const address = server.address();
		if (address === null || typeof address === "string") {
			throw new Error("Expected a TCP address");
		}
		const client = createCloudflareClientWithToken({
			apiToken: "dummy-token",
			baseURL: `http://127.0.0.1:${address.port}/client/v4`,
		});
		const form = new FormData();
		form.set("metadata", JSON.stringify({ main_module: "index.js" }));
		// Larger than one slice, so it is handed to undici in several.
		const script = "x".repeat(200 * 1024);
		form.set(
			"index.js",
			new Blob([script], { type: "application/javascript+module" }),
			"index.js"
		);

		await expect(
			requestApi(client, "PUT", "/workers/scripts/w", { body: form })
		).resolves.toEqual({ ok: true });
		expect(received?.contentType).toMatch(/^multipart\/form-data; boundary=/);
		expect(received?.body).toContain('{"main_module":"index.js"}');
		expect(received?.body).toContain(script);
	});

	it("fails an upload whose server never responds once the body is sent", async () => {
		let bodyReceived!: () => void;
		const received = new Promise<void>((resolve) => {
			bodyReceived = resolve;
		});
		// Reads the whole body, then never responds.
		const outcome = await upload((request) => {
			request.resume();
			request.on("end", () => bodyReceived());
		}, 1024);

		await received;
		await expectIdleTimeout(outcome);
	});

	it("fails an upload whose server stops reading the body", async () => {
		let requestArrived!: () => void;
		const arrived = new Promise<void>((resolve) => {
			requestArrived = resolve;
		});
		// Never reads the body, nor responds.
		const outcome = await upload((request) => {
			request.pause();
			requestArrived();
		}, LARGE_BODY_SIZE);

		await arrived;
		await expectIdleTimeout(outcome);
	});
});

describe("upload dispatcher", () => {
	const LEGACY_SLOT = Symbol.for("undici.globalDispatcher.1");
	const CURRENT_SLOT = Symbol.for("undici.globalDispatcher.2");
	const slots = globalThis as unknown as Record<symbol, unknown>;
	const saved = { legacy: slots[LEGACY_SLOT], current: slots[CURRENT_SLOT] };

	type Dispatch = (
		options: Record<string, unknown>,
		handler: object
	) => boolean;

	afterEach(() => {
		vi.useRealTimers();
		// undici defines these slots as writable but not configurable.
		slots[LEGACY_SLOT] = saved.legacy;
		slots[CURRENT_SLOT] = saved.current;
	});

	/** The dispatcher the wrapper hands to `fetch`. */
	async function uploadDispatcher(): Promise<{ dispatch: Dispatch }> {
		let dispatcher: { dispatch: Dispatch } | undefined;
		const fetchImpl = vi.fn<typeof globalThis.fetch>(async (_input, init) => {
			dispatcher = (init as { dispatcher: { dispatch: Dispatch } }).dispatcher;
			return new Response(null);
		});
		await withUploadIdleTimeout(fetchImpl)("https://api.test/upload");
		if (!dispatcher) {
			throw new Error("Expected fetch to receive a dispatcher");
		}
		return dispatcher;
	}

	async function* body(): AsyncGenerator<Uint8Array> {
		yield new Uint8Array(3 * 64 * 1024);
	}

	const legacyHandler = () => ({
		onConnect: vi.fn(),
		onHeaders: vi.fn(),
		onData: vi.fn(),
		onComplete: vi.fn(),
		onError: vi.fn(),
	});
	const currentHandler = () => ({
		onRequestStart: vi.fn(),
		onResponseStart: vi.fn(),
		onResponseData: vi.fn(),
		onResponseEnd: vi.fn(),
		onResponseError: vi.fn(),
	});

	it.each([
		{ protocol: "legacy", handler: legacyHandler, slot: LEGACY_SLOT },
		{ protocol: "current", handler: currentHandler, slot: CURRENT_SLOT },
	])(
		"sends $protocol-protocol uploads through the global dispatcher fetch uses",
		async ({ handler, slot }) => {
			const legacy = { dispatch: vi.fn<Dispatch>(() => true) };
			const current = { dispatch: vi.fn<Dispatch>(() => true) };
			slots[LEGACY_SLOT] = legacy;
			slots[CURRENT_SLOT] = current;
			const expected = slot === LEGACY_SLOT ? legacy : current;
			const other = slot === LEGACY_SLOT ? current : legacy;

			const dispatcher = await uploadDispatcher();
			const original = handler();
			dispatcher.dispatch({ method: "PUT", body: body() }, original);

			expect(other.dispatch).not.toHaveBeenCalled();
			expect(expected.dispatch).toHaveBeenCalledOnce();
			const [options, wrapped] = expected.dispatch.mock.calls[0] ?? [];
			expect(options).toMatchObject({ method: "PUT", headersTimeout: 0 });
			// The wrapper keeps exactly the handler's methods, so undici sees the
			// same protocol.
			for (const name of Object.keys(original)) {
				expect(typeof (wrapped as Record<string, unknown>)[name]).toBe(
					"function"
				);
			}
			for (const name of Object.keys(
				handler === legacyHandler ? currentHandler() : legacyHandler()
			)) {
				expect(name in (wrapped as object)).toBe(false);
			}
		}
	);

	it("reports whether the global dispatcher is a mock", async () => {
		slots[LEGACY_SLOT] = { dispatch: () => true, isMockActive: true };
		slots[CURRENT_SLOT] = { dispatch: () => true };
		const dispatcher = await uploadDispatcher();
		expect(dispatcher).toHaveProperty("isMockActive", true);

		slots[LEGACY_SLOT] = { dispatch: () => true };
		expect(dispatcher).toHaveProperty("isMockActive", false);
	});

	it("aborts a current-protocol upload that stops making progress", async () => {
		const current = { dispatch: vi.fn<Dispatch>(() => true) };
		slots[CURRENT_SLOT] = current;
		vi.useFakeTimers(FAKE_TIMERS);

		const dispatcher = await uploadDispatcher();
		dispatcher.dispatch({ method: "PUT", body: body() }, currentHandler());
		const [options, wrapped] = current.dispatch.mock.calls[0] ?? [];
		if (!options || !wrapped) {
			throw new Error("Expected the upload to be dispatched");
		}
		const abort = vi.fn();
		(wrapped as ReturnType<typeof currentHandler>).onRequestStart(
			{ abort },
			{}
		);
		const slices = (options.body as AsyncIterable<Uint8Array>)[
			Symbol.asyncIterator
		]();

		// Each slice undici takes restarts the deadline.
		for (let slice = 0; slice < 3; slice++) {
			await vi.advanceTimersByTimeAsync(UPLOAD_IDLE_TIMEOUT_MS - 1_000);
			await slices.next();
		}
		expect(abort).not.toHaveBeenCalled();

		await vi.advanceTimersByTimeAsync(UPLOAD_IDLE_TIMEOUT_MS);
		expect(abort).toHaveBeenCalledOnce();
		expect(abort.mock.calls[0]?.[0]).toMatchObject({
			code: "UND_ERR_HEADERS_TIMEOUT",
		});
	});
});
