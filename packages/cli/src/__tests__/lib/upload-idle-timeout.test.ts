import { createServer } from "node:http";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { fetch as undiciFetch } from "../../../node_modules/undici/index.js";
import {
	UPLOAD_IDLE_TIMEOUT_MS,
	withUploadIdleTimeout,
} from "../../lib/api-upload.js";
import { createCloudflareClientWithToken, requestApi } from "../../lib/auth.js";
import type { IncomingMessage, Server } from "node:http";

// More than loopback socket buffers hold, so reading it means the client has
// sent more of the body, and an upload this size can't finish while the
// server isn't reading.
const STEP_BYTES = 16 * 1024 * 1024;
const LARGE_BODY_SIZE = 4 * STEP_BYTES;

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

/** Read at least `bytes` more of the body, or until the request closes. */
async function readAtLeast(
	request: IncomingMessage,
	bytes: number
): Promise<void> {
	const target = request.socket.bytesRead + bytes;
	await new Promise<void>((resolve) => {
		const finish = () => {
			request.off("data", onData);
			request.off("close", finish);
			request.pause();
			resolve();
		};
		const onData = () => {
			if (request.socket.bytesRead >= target) {
				finish();
			}
		};
		request.on("data", onData);
		request.once("close", finish);
		request.resume();
	});
}

/**
 * Expect the upload to fail with a headers timeout once it has made no
 * progress for the idle limit, and not before. A client still fills socket
 * buffers for a moment after the server stops reading, so its last progress
 * may come a little after the time this is called at.
 */
async function expectIdleTimeout(
	outcome: Outcome,
	expected: object
): Promise<void> {
	await vi.advanceTimersByTimeAsync(UPLOAD_IDLE_TIMEOUT_MS - 1_000);
	expect(outcome.settled).toBeUndefined();

	for (let i = 0; i < 10 && outcome.settled === undefined; i++) {
		await vi.advanceTimersByTimeAsync(UPLOAD_IDLE_TIMEOUT_MS);
	}
	await vi.waitFor(() => expect(outcome.settled).toBeDefined());
	expect(outcome.settled).toMatchObject({ error: expected });
}

const requestApiTimeout = {
	message: "Request failed: fetch failed",
	cause: { cause: { code: "UND_ERR_HEADERS_TIMEOUT" } },
};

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

	async function listen(
		onRequest: (request: IncomingMessage) => void
	): Promise<string> {
		server = createServer(onRequest);
		await new Promise<void>((resolve) => {
			server?.listen(0, "127.0.0.1", () => resolve());
		});
		const address = server.address();
		if (address === null || typeof address === "string") {
			throw new Error("Expected a TCP address");
		}
		vi.useFakeTimers({
			toFake: [
				"setTimeout",
				"clearTimeout",
				"setInterval",
				"clearInterval",
				"Date",
			],
		});
		return `http://127.0.0.1:${address.port}`;
	}

	function upload(origin: string, bodySize: number): Outcome {
		const client = createCloudflareClientWithToken({
			apiToken: "dummy-token",
			baseURL: `${origin}/client/v4`,
		});
		return settle(
			requestApi(client, "PUT", "/objects/idle", {
				body: new Blob([new Uint8Array(bodySize)]),
				headers: { "Content-Type": "application/octet-stream" },
			})
		);
	}

	it("fails an upload whose server never responds once the body is sent", async () => {
		let bodyReceived!: () => void;
		const received = new Promise<void>((resolve) => {
			bodyReceived = resolve;
		});
		// Reads the whole body, then never responds.
		const origin = await listen((request) => {
			request.resume();
			request.on("end", () => bodyReceived());
		});
		const outcome = upload(origin, 1024);

		await received;
		await expectIdleTimeout(outcome, requestApiTimeout);
	});

	it("fails an upload whose server stops reading the body", async () => {
		let requestArrived!: () => void;
		const arrived = new Promise<void>((resolve) => {
			requestArrived = resolve;
		});
		// Never reads the body, nor responds.
		const origin = await listen((request) => {
			request.pause();
			requestArrived();
		});
		const outcome = upload(origin, LARGE_BODY_SIZE);

		await arrived;
		await expectIdleTimeout(outcome, requestApiTimeout);
	});

	it("applies to fetch implementations using undici's current handler protocol", async () => {
		// undici's own fetch passes handlers with `onRequestStart` and uses the
		// newer global dispatcher symbol, as Node's fetch does from undici 8.
		let requestArrived!: (request: IncomingMessage) => void;
		const arrived = new Promise<IncomingMessage>((resolve) => {
			requestArrived = resolve;
		});
		// Reads the body only when the test does, and never responds.
		const origin = await listen((request) => {
			request.pause();
			requestArrived(request);
		});
		const fetchWithIdleTimeout = withUploadIdleTimeout(
			undiciFetch as unknown as typeof globalThis.fetch
		);
		const outcome = settle(
			fetchWithIdleTimeout(`${origin}/objects/idle`, {
				method: "PUT",
				body: new Uint8Array(6 * STEP_BYTES),
			})
		);

		// Progress past 300 s keeps the upload going...
		const request = await arrived;
		for (let step = 0; step < 4; step++) {
			await vi.advanceTimersByTimeAsync(100_000);
			await readAtLeast(request, STEP_BYTES);
		}
		expect(outcome.settled).toBeUndefined();

		// ...until it stops.
		await expectIdleTimeout(outcome, {
			message: "fetch failed",
			cause: { code: "UND_ERR_HEADERS_TIMEOUT" },
		});
	});
});
