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

describe("stream videos direct-upload create defaults", () => {
	runInTempDir();

	const ENV = { CLOUDFLARE_ACCOUNT_ID: "test-account", NO_COLOR: "1" };
	let log: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		log = vi.spyOn(console, "log").mockImplementation(() => {});
	});
	afterEach(() => log.mockRestore());

	function dryRunBody(): Record<string, unknown> {
		const text = log.mock.calls
			.map((call: unknown[]) => String(call[0]))
			.join("\n");
		return JSON.parse(text).body;
	}

	it("does not send the schema's prose default for an omitted --expiry", async () => {
		const { exitCode } = await runCf(
			[
				"stream",
				"videos",
				"direct-upload",
				"create",
				"--max-duration-seconds",
				"3600",
				"--dry-run",
			],
			ENV
		);

		expect(exitCode).toBe(0);
		const body = dryRunBody();
		expect(body).toMatchObject({ maxDurationSeconds: 3600 });
		expect(body).not.toHaveProperty("expiry");
		expect(JSON.stringify(body)).not.toContain("Now + 30 minutes");
	});

	it("sends an explicit RFC 3339 --expiry unchanged", async () => {
		const { exitCode } = await runCf(
			[
				"stream",
				"videos",
				"direct-upload",
				"create",
				"--max-duration-seconds",
				"3600",
				"--expiry",
				"2030-01-02T02:20:00Z",
				"--dry-run",
			],
			ENV
		);

		expect(exitCode).toBe(0);
		expect(dryRunBody()).toMatchObject({ expiry: "2030-01-02T02:20:00Z" });
	});
});
