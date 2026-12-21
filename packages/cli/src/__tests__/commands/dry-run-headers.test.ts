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

/**
 * Generated operations that send a request header from a flag (for example
 * `If-Match`) must show that header in their `--dry-run` preview, so the
 * preview matches the request that would be sent (cloudflare/cf#1112).
 */
describe("generated dry-run previews request headers", () => {
	runInTempDir();

	const ENV = { CLOUDFLARE_ACCOUNT_ID: "test-account", NO_COLOR: "1" };
	let log: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		log = vi.spyOn(console, "log").mockImplementation(() => {});
	});
	afterEach(() => log.mockRestore());

	function output(): string {
		return log.mock.calls.map((call: unknown[]) => String(call[0])).join("\n");
	}

	it("shows the If-Match header supplied with --if-match", async () => {
		const { exitCode } = await runCf(
			[
				"billing",
				"spend-policies",
				"delete",
				"policy-1",
				"--if-match",
				"7",
				"--force",
				"--dry-run",
			],
			ENV
		);

		expect(exitCode).toBe(0);
		expect(output()).toContain("If-Match");
		expect(output()).toContain('"7"');
	});
});
