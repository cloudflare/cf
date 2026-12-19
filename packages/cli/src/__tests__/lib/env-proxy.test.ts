import { execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vite-plus/test";
import type { Server } from "node:http";

const PACKAGE_ROOT = fileURLToPath(new URL("../../../", import.meta.url));

// Node 22 and early Node 24 releases put an env-aware dispatcher in Undici's
// legacy global slot (.1) when NODE_USE_ENV_PROXY=1, and leave the current slot
// (.2) empty. Newer Node releases fill both. This preload reproduces the first
// state, so the test does not depend on the Node version running it.
const NODE_ENV_PROXY_PRELOAD = `
import { createRequire } from "node:module";
const require = createRequire(${JSON.stringify(PACKAGE_ROOT + "package.json")});
const EnvHttpProxyAgent = require("undici/lib/dispatcher/env-http-proxy-agent.js");
const Dispatcher1Wrapper = require("undici/lib/dispatcher/dispatcher1-wrapper.js");
Object.defineProperty(globalThis, Symbol.for("undici.globalDispatcher.1"), {
	value: new Dispatcher1Wrapper(new EnvHttpProxyAgent()),
	writable: true,
	enumerable: false,
	configurable: false,
});
`;

describe("proxy environment variables", () => {
	let proxy: Server | undefined;
	let home: string | undefined;

	afterEach(async () => {
		await new Promise<void>((resolve) => {
			if (proxy) {
				proxy.close(() => resolve());
			} else {
				resolve();
			}
		});
		proxy = undefined;
		if (home) {
			await rm(home, { recursive: true, force: true });
			home = undefined;
		}
	});

	it("sends API requests through HTTP_PROXY when Node installed an env-proxy dispatcher", async () => {
		const requested: string[] = [];
		proxy = createServer((req, res) => {
			requested.push(req.url ?? "");
			res.setHeader("content-type", "application/json");
			res.end(
				JSON.stringify({
					success: true,
					errors: [],
					messages: [],
					result: [],
					result_info: { page: 1, per_page: 20, count: 0, total_count: 0 },
				})
			);
		});
		await new Promise<void>((resolve) => {
			proxy?.listen(0, "127.0.0.1", resolve);
		});
		const address = proxy.address();
		if (!address || typeof address === "string") {
			throw new Error("proxy did not start");
		}
		home = await mkdtemp(join(tmpdir(), "cf-proxy-"));

		const env = { ...process.env };
		for (const name of Object.keys(env)) {
			if (/^(https?|all|no)_proxy$/i.test(name) || name === "NODE_OPTIONS") {
				delete env[name];
			}
		}
		await new Promise<void>((resolve) => {
			execFile(
				process.execPath,
				[
					"--import",
					`data:text/javascript,${encodeURIComponent(NODE_ENV_PROXY_PRELOAD)}`,
					"--import",
					"tsx",
					"src/dev.ts",
					"zones",
					"list",
				],
				{
					cwd: PACKAGE_ROOT,
					env: {
						...env,
						HOME: home,
						USERPROFILE: home,
						XDG_CONFIG_HOME: join(home as string, "config"),
						DO_NOT_TRACK: "1",
						CLOUDFLARE_API_TOKEN: "a".repeat(40),
						CLOUDFLARE_API_BASE_URL: "http://cf-api.invalid/client/v4",
						HTTP_PROXY: `http://127.0.0.1:${address.port}`,
					},
					timeout: 60_000,
				},
				() => resolve()
			);
		});

		expect(requested.filter((url) => url.includes("/zones"))).toEqual([
			"http://cf-api.invalid/client/v4/zones",
		]);
	}, 90_000);
});
