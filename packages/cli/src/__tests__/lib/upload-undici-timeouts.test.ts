import { createServer } from "node:http";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { createCloudflareClientWithToken, requestApi } from "../../lib/auth.js";
import type { IncomingMessage, Server } from "node:http";

// Undici's default `headersTimeout` is 300 s, counted from the start of the
// request. A server that only responds once it has read the whole body, as the
// R2 object upload endpoint does, therefore can't be sent anything that takes
// longer than that to transmit, however steadily it flows. Fake timers let
// the test pass the time without waiting, while the server reads the body in
// steps.
const STEP_MS = 100_000;
const STEPS = 4;
// More than loopback socket buffers hold, so reading it means the client has
// sent more of the body since the last step.
const STEP_BYTES = 16 * 1024 * 1024;
const BODY_SIZE = (STEPS + 2) * STEP_BYTES;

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

describe("uploads that take longer than undici's default headers timeout", () => {
	let server: Server | undefined;

	afterEach(async () => {
		vi.useRealTimers();
		vi.unstubAllEnvs();
		if (server) {
			server.closeAllConnections();
			await new Promise<void>((resolve) => {
				server?.close(() => resolve());
			});
			server = undefined;
		}
	});

	it("does not fail a binary upload that keeps sending for longer than 300 s", async () => {
		let requestArrived!: (request: IncomingMessage) => void;
		const arrived = new Promise<IncomingMessage>((resolve) => {
			requestArrived = resolve;
		});
		server = createServer((request, response) => {
			// Read nothing until the test does.
			request.pause();
			request.on("end", () => {
				response.writeHead(200, { "content-type": "application/json" });
				response.end(JSON.stringify({ success: true, result: { ok: true } }));
			});
			requestArrived(request);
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

		vi.useFakeTimers({
			toFake: [
				"setTimeout",
				"clearTimeout",
				"setInterval",
				"clearInterval",
				"Date",
			],
		});
		const outcome = requestApi<{ ok: boolean }>(client, "PUT", "/objects/big", {
			body: new Blob([new Uint8Array(BODY_SIZE)]),
			headers: { "Content-Type": "application/octet-stream" },
		}).then(
			(value) => ({ value }),
			(error: unknown) => ({ error })
		);

		const request = await arrived;
		for (let step = 0; step < STEPS; step++) {
			await vi.advanceTimersByTimeAsync(STEP_MS);
			await readAtLeast(request, STEP_BYTES);
		}
		// The upload was still being sent after more than 300 s.
		expect(request.socket.bytesRead).toBeLessThan(BODY_SIZE);
		request.resume();

		expect(await outcome).toEqual({ value: { ok: true } });
	});
});
