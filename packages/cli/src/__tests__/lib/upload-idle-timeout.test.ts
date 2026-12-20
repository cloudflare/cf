import { createServer } from "node:http";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { UPLOAD_IDLE_TIMEOUT_MS } from "../../lib/api-upload.js";
import { createCloudflareClientWithToken, requestApi } from "../../lib/auth.js";
import type { IncomingMessage, Server } from "node:http";

// More than loopback socket buffers hold, so the upload can't finish while
// the server isn't reading.
const LARGE_BODY_SIZE = 64 * 1024 * 1024;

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

	async function startUpload(
		onRequest: (request: IncomingMessage) => void,
		bodySize: number
	) {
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

		vi.useFakeTimers({
			toFake: [
				"setTimeout",
				"clearTimeout",
				"setInterval",
				"clearInterval",
				"Date",
			],
		});
		const result: { settled?: { value: unknown } | { error: unknown } } = {};
		void requestApi(client, "PUT", "/objects/idle", {
			body: new Blob([new Uint8Array(bodySize)]),
			headers: { "Content-Type": "application/octet-stream" },
		}).then(
			(value) => {
				result.settled = { value };
			},
			(error: unknown) => {
				result.settled = { error };
			}
		);
		return result;
	}

	async function expectTimeoutAfterIdleLimit(result: {
		settled?: unknown;
	}): Promise<void> {
		await vi.advanceTimersByTimeAsync(UPLOAD_IDLE_TIMEOUT_MS - 1_000);
		expect(result.settled).toBeUndefined();

		await vi.advanceTimersByTimeAsync(2_000);
		await vi.waitFor(() => expect(result.settled).toBeDefined());
		expect(result.settled).toMatchObject({
			error: {
				message: "Request failed: fetch failed",
				cause: { cause: { code: "UND_ERR_HEADERS_TIMEOUT" } },
			},
		});
	}

	it("fails an upload whose server never responds once the body is sent", async () => {
		let bodyReceived!: () => void;
		const received = new Promise<void>((resolve) => {
			bodyReceived = resolve;
		});
		// Reads the whole body, then never responds.
		const result = await startUpload((request) => {
			request.resume();
			request.on("end", () => bodyReceived());
		}, 1024);

		await received;
		await expectTimeoutAfterIdleLimit(result);
	});

	it("fails an upload whose server stops reading the body", async () => {
		let requestArrived!: () => void;
		const arrived = new Promise<void>((resolve) => {
			requestArrived = resolve;
		});
		// Never reads the body, nor responds.
		const result = await startUpload((request) => {
			request.pause();
			requestArrived();
		}, LARGE_BODY_SIZE);

		await arrived;
		await expectTimeoutAfterIdleLimit(result);
	});
});
