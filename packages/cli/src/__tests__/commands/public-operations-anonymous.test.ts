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
import { isAgenticOrNonInteractive } from "../../lib/interactive.js";
import { server, setupMsw, TEST_BASE_URL } from "../helpers/msw.js";
import { runCf } from "../helpers/run-cf.js";

vi.mock("../../lib/interactive.js", async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	isAgenticOrNonInteractive: vi.fn(),
}));

/**
 * Generated commands for operations that OpenAPI marks as public (#1108).
 * `billing rate-plans get` and `ips list` both offer anonymous access next to
 * token auth, so a logged-out caller must reach the API without credentials,
 * while a caller with a token still authenticates.
 *
 * `runInTempDir` isolates HOME/XDG so a developer's stored OAuth token cannot
 * stand in for the missing credentials.
 */
describe("generated public API commands without credentials", () => {
	runInTempDir();
	setupMsw();

	const LOGGED_OUT_ENV = {
		CLOUDFLARE_API_TOKEN: undefined,
		CLOUDFLARE_API_KEY: undefined,
		CLOUDFLARE_EMAIL: undefined,
		CLOUDFLARE_API_BASE_URL: TEST_BASE_URL,
	};

	let logSpy: ReturnType<typeof vi.spyOn>;
	let errSpy: ReturnType<typeof vi.spyOn>;
	let errorLogSpy: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		vi.mocked(isAgenticOrNonInteractive).mockReset().mockReturnValue(false);
		logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
		errSpy = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
		errorLogSpy = vi.spyOn(console, "error").mockImplementation(() => {});
	});

	afterEach(() => {
		logSpy.mockRestore();
		errSpy.mockRestore();
		errorLogSpy.mockRestore();
	});

	function stdout(): string {
		return logSpy.mock.calls.map((c: unknown[]) => String(c[0])).join("\n");
	}

	it("sends `billing rate-plans get` anonymously when logged out", async () => {
		let captured: Headers | undefined;
		server.use(
			http.get(
				`${TEST_BASE_URL}/billing/rate_plans/teams_free`,
				({ request }) => {
					captured = request.headers;
					return HttpResponse.json({
						success: true,
						errors: [],
						messages: [],
						result: { public_key: "teams_free" },
					});
				}
			)
		);

		await expect(
			runCf(["billing", "rate-plans", "get", "teams_free"], LOGGED_OUT_ENV)
		).resolves.toEqual({ exitCode: 0 });

		expect(captured).toBeDefined();
		expect(captured?.get("authorization")).toBeNull();
		expect(JSON.parse(stdout())).toEqual({ public_key: "teams_free" });
	});

	it("sends `ips list` anonymously when logged out", async () => {
		let captured: Headers | undefined;
		server.use(
			http.get(`${TEST_BASE_URL}/ips`, ({ request }) => {
				captured = request.headers;
				return HttpResponse.json({
					success: true,
					errors: [],
					messages: [],
					result: { ipv4_cidrs: ["192.0.2.0/24"], ipv6_cidrs: [] },
				});
			})
		);

		await expect(runCf(["ips", "list"], LOGGED_OUT_ENV)).resolves.toEqual({
			exitCode: 0,
		});

		expect(captured).toBeDefined();
		expect(captured?.get("authorization")).toBeNull();
		expect(JSON.parse(stdout())).toEqual({
			ipv4_cidrs: ["192.0.2.0/24"],
			ipv6_cidrs: [],
		});
	});

	it("still authenticates `ips list` when a token is available", async () => {
		let captured: Headers | undefined;
		server.use(
			http.get(`${TEST_BASE_URL}/ips`, ({ request }) => {
				captured = request.headers;
				return HttpResponse.json({
					success: true,
					errors: [],
					messages: [],
					result: { ipv4_cidrs: [], ipv6_cidrs: [] },
				});
			})
		);

		await expect(
			runCf(["ips", "list"], {
				...LOGGED_OUT_ENV,
				CLOUDFLARE_API_TOKEN: "test-token",
			})
		).resolves.toEqual({ exitCode: 0 });

		expect(captured?.get("authorization")).toBe("Bearer test-token");
	});
});
