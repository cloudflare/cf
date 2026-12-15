import { runInTempDir } from "@cloudflare/workers-utils/test-helpers";
import { http, HttpResponse } from "msw/http";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { captureOutput } from "../helpers/capture-output.js";
import { server, setupMsw, TEST_BASE_URL } from "../helpers/msw.js";
import { runCf } from "../helpers/run-cf.js";

describe("generated number flags", () => {
	runInTempDir();
	setupMsw();
	afterEach(() => vi.restoreAllMocks());
	const accountId = "0123456789abcdef0123456789abcdef";
	const env = {
		CI: "true",
		CF_SEND_TELEMETRY: "false",
		CLOUDFLARE_API_TOKEN: "test-token",
		CLOUDFLARE_ACCOUNT_ID: accountId,
		CLOUDFLARE_API_BASE_URL: TEST_BASE_URL,
	};
	const url = `${TEST_BASE_URL}/accounts/${accountId}/workers/scripts/example/deployments`;
	const command = (maxDelay: string) => [
		"workers",
		"deployments",
		"create",
		"--worker",
		"example",
		"--strategy",
		"percentage",
		"--versions",
		'[{"version_id":"023e105f-2a42-4f8b-a1c1-73f6a2a30c0f","percentage":100}]',
		"--durable-objects-code-update-mode",
		"deferred",
		"--durable-objects-code-update-max-delay",
		maxDelay,
	];

	// yargs reads these as NaN, which JSON would send as null.
	it.each(["30s", "5m"])(
		"rejects %s instead of sending a null delay",
		async (maxDelay) => {
			const output = captureOutput();
			const requested = vi.fn(() =>
				HttpResponse.json({ success: true, result: {} })
			);
			server.use(http.post(url, requested));
			for (const dryRun of [true, false]) {
				await expect(
					runCf([...command(maxDelay), ...(dryRun ? ["--dry-run"] : [])], env)
				).rejects.toThrow(
					"--durable-objects-code-update-max-delay expects a finite number."
				);
			}
			expect(output.stdout()).toBe("");
			expect(requested).not.toHaveBeenCalled();
		}
	);

	it("previews and sends a finite delay", async () => {
		const output = captureOutput();
		await runCf([...command("30"), "--dry-run"], env);
		const preview = JSON.parse(output.stdout()) as {
			body: { code_update_strategy: unknown };
		};
		expect(preview.body.code_update_strategy).toEqual({
			mode: "deferred",
			max_delay: 30,
		});
		let sent: unknown;
		server.use(
			http.post(url, async ({ request }) => {
				sent = await request.json();
				return HttpResponse.json({ success: true, result: {} });
			})
		);
		await runCf(command("30"), env);
		expect(sent).toEqual(preview.body);
	});

	// cloudflare/cf#860: the schema's `vector` is an array of numbers.
	describe("number array flags", () => {
		const queryUrl = `${TEST_BASE_URL}/accounts/${accountId}/vectorize/v2/indexes/test-idx/query`;
		const query = ["vectorize", "vectors", "query", "test-idx"];

		it("previews --vector values as numbers", async () => {
			const output = captureOutput();
			await runCf(
				[...query, "--vector", "0.1", "0.2", "0.3", "--dry-run"],
				env
			);
			const preview = JSON.parse(output.stdout()) as {
				body: { vector: unknown };
			};
			expect(preview.body.vector).toEqual([0.1, 0.2, 0.3]);
		});

		it("sends --vector values as numbers", async () => {
			let sent: unknown;
			server.use(
				http.post(queryUrl, async ({ request }) => {
					sent = await request.json();
					return HttpResponse.json({
						success: true,
						result: { count: 0, matches: [] },
					});
				})
			);
			await runCf([...query, "--vector", "0.1", "0.2", "0.3"], env);
			expect(sent).toMatchObject({ vector: [0.1, 0.2, 0.3] });
		});
	});
});
