import { runInTempDir, seed } from "@cloudflare/workers-utils/test-helpers";
import {
	afterEach,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vite-plus/test";
import { runCf } from "../helpers/run-cf.js";

describe("cf previews group", () => {
	let out: ReturnType<typeof vi.spyOn>;
	let log: ReturnType<typeof vi.spyOn>;
	beforeEach(() => {
		out = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
		log = vi.spyOn(console, "log").mockImplementation(() => {});
	});
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("keeps the deployment workflow available in group help", async () => {
		await runCf(["previews", "--help"]);
		const output =
			out.mock.calls.map((call: unknown[]) => String(call[0])).join("") +
			log.mock.calls.map((call: unknown[]) => String(call[0])).join("\n");
		expect(output).toContain("Manage Worker Previews");
		expect(output).toContain("previews deploy");
		expect(output).not.toContain("[preview-name]");
	});

	it("keeps local mode unavailable for Preview deployment", async () => {
		await expect(
			runCf(["previews", "deploy", "--preview-name", "feature", "--local"])
		).rejects.toThrow("--local is not supported by cf previews deploy.");
	});

	describe("--dry-run", () => {
		runInTempDir();

		it("checks the Build Output without deploying", async () => {
			vi.stubEnv("CLOUDFLARE_ACCOUNT_ID", undefined);
			await seed({
				".cloudflare/output/v1/config.json": JSON.stringify({
					buildContext: { isPreview: true },
				}),
				".cloudflare/output/v1/workers/default/worker.config.json":
					JSON.stringify({
						name: "test-worker",
						compatibilityDate: "2025-01-01",
					}),
				".cloudflare/output/v1/workers/default/bundle/index.js":
					"export default { fetch() { return new Response('ok'); } }",
			});
			const { exitCode } = await runCf([
				"previews",
				"deploy",
				"--preview-name",
				"feature",
				"--prebuilt",
				"--dry-run",
			]);
			expect(exitCode).toBe(0);
			expect(JSON.parse(String(log.mock.calls[0]?.[0]))).toEqual({
				command: "cf previews deploy",
				dryRun: true,
				executed: false,
				validated: "build output",
			});
		});

		it("fails without a Build Output", async () => {
			await expect(
				runCf([
					"previews",
					"deploy",
					"--preview-name",
					"feature",
					"--prebuilt",
					"--dry-run",
				])
			).rejects.toThrow();
		});
	});
});
