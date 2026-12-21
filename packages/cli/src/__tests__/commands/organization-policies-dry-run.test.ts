import { runInTempDir } from "@cloudflare/workers-utils/test-helpers";
import {
	afterEach,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vite-plus/test";
import { runCf } from "../helpers/run-cf.js";

// The organization policy writes are conditional on If-Policy-Revision, so a
// preview without it would not describe the request that is sent (#1112).
describe("organization policy dry runs", () => {
	runInTempDir();

	const ENV = { NO_COLOR: "1" };
	let log: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		log = vi.spyOn(console, "log").mockImplementation(() => {});
	});
	afterEach(() => log.mockRestore());

	function preview(): { headers?: Record<string, string> } {
		return JSON.parse(String(log.mock.lastCall?.[0]));
	}

	it("shows the policy revision for a default-deny replacement", async () => {
		const { exitCode } = await runCf(
			[
				"organization-policies",
				"default-deny",
				"replace",
				"0123abcd",
				"--if-policy-revision",
				"4",
				"--enabled=false",
				"--dry-run",
			],
			ENV
		);

		expect(exitCode).toBe(0);
		expect(preview().headers).toEqual({ "If-Policy-Revision": "4" });
	});

	it("shows the policy revision for an exclusion write", async () => {
		const { exitCode } = await runCf(
			[
				"organization-policies",
				"enforce-twofactor",
				"exclusions",
				"delete",
				"4567ef01",
				"--organization-id",
				"0123abcd",
				"--if-policy-revision",
				"9",
				"--force",
				"--dry-run",
			],
			ENV
		);

		expect(exitCode).toBe(0);
		expect(preview().headers).toEqual({ "If-Policy-Revision": "9" });
	});
});
