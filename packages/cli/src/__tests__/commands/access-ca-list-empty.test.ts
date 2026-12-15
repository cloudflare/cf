import { runInTempDir } from "@cloudflare/workers-utils/test-helpers";
import { http, HttpResponse } from "msw/http";
import {
	afterEach,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vite-plus/test";
import { server, setupMsw, TEST_BASE_URL } from "../helpers/msw.js";
import { runCf } from "../helpers/run-cf.js";

/**
 * cloudflare/cf#105: a list command whose API response has `result: null`
 * (nothing to list) printed 0 bytes on stdout and exited 0, so
 * `cf ... | jq` failed. Every list prints JSON, `[]` when empty.
 */
describe("cf zero-trust access applications short-lived-certificates list (empty)", () => {
	runInTempDir();
	setupMsw();

	const ENV = {
		CLOUDFLARE_API_TOKEN: "test-token",
		CLOUDFLARE_ACCOUNT_ID: "acc-1",
		CLOUDFLARE_API_BASE_URL: TEST_BASE_URL,
	};
	const ARGV = [
		"zero-trust",
		"access",
		"applications",
		"short-lived-certificates",
		"list",
	];

	let logSpy: ReturnType<typeof vi.spyOn>;
	let errSpy: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
		errSpy = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
	});

	afterEach(() => {
		logSpy.mockRestore();
		errSpy.mockRestore();
	});

	function stdout(): string {
		return logSpy.mock.calls.map((c: unknown[]) => String(c[0])).join("\n");
	}

	it("prints [] when the API returns an empty array (control)", async () => {
		server.use(
			http.get(`${TEST_BASE_URL}/accounts/acc-1/access/apps/ca`, () =>
				HttpResponse.json({ success: true, errors: [], result: [] })
			)
		);
		await expect(runCf(ARGV, ENV)).resolves.toEqual({ exitCode: 0 });
		expect(stdout()).toBe("[]");
	});

	it("prints [] when the API returns a null result", async () => {
		server.use(
			http.get(`${TEST_BASE_URL}/accounts/acc-1/access/apps/ca`, () =>
				HttpResponse.json({ success: true, errors: [], result: null })
			)
		);
		await expect(runCf(ARGV, ENV)).resolves.toEqual({ exitCode: 0 });
		expect(stdout()).toBe("[]");
	});
});
