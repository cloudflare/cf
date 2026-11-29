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

// cloudflare/cf#821: the send operation's body schema requires `from` and
// `subject`, at least one of `to`/`cc`/`bcc`, and at least one of
// `text`/`html`. A dry run must reject a request missing any of them.
describe("email-sending send dry run required body input", () => {
	runInTempDir();

	const ENV = { CLOUDFLARE_ACCOUNT_ID: "test-account", NO_COLOR: "1" };
	let log: ReturnType<typeof vi.spyOn>;
	let stderr: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		log = vi.spyOn(console, "log").mockImplementation(() => {});
		stderr = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
	});
	afterEach(() => {
		log.mockRestore();
		stderr.mockRestore();
	});

	function output(): string {
		return log.mock.calls.map((call: unknown[]) => String(call[0])).join("\n");
	}

	async function run(args: string[]): Promise<{ failed: boolean }> {
		try {
			const { exitCode } = await runCf(
				["email-sending", "send", "--subject", "Example", ...args, "--dry-run"],
				ENV
			);
			return { failed: exitCode !== 0 };
		} catch {
			return { failed: true };
		}
	}

	it.each([
		{
			missing: "the sender",
			args: ["--cc-address", "recipient@example.net", "--text", "body"],
		},
		{
			missing: "a recipient",
			args: ["--from-address", "author@example.com", "--text", "body"],
		},
		{
			missing: "message content",
			args: [
				"--from-address",
				"author@example.com",
				"--cc-address",
				"recipient@example.net",
			],
		},
	])("rejects a request missing $missing", async ({ args }) => {
		const { failed } = await run(args);

		expect(failed).toBe(true);
		expect(output()).not.toContain('"body"');
	});

	it("previews a complete CC-only request", async () => {
		const { failed } = await run([
			"--from-address",
			"author@example.com",
			"--cc-address",
			"recipient@example.net",
			"--text",
			"body",
		]);

		expect(failed).toBe(false);
		const preview = JSON.parse(output()) as { body: unknown };
		expect(preview.body).toEqual({
			cc: { address: "recipient@example.net" },
			from: { address: "author@example.com" },
			subject: "Example",
			text: "body",
		});
	});
});
