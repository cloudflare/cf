import { runInTempDir, seed } from "@cloudflare/workers-utils/test-helpers";
import { http, HttpResponse } from "msw/http";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { handleError } from "../../../lib/errors.js";
import { mockOutputStreams } from "../../helpers/capture-output.js";
import { createMockDeployContext } from "../../helpers/mock-deploy-context.js";
import { createFetchResult, msw, setupMsw } from "../../helpers/msw.js";
import { runCf } from "../../helpers/run-cf.js";
import {
	ACCOUNT_ID,
	mockDefaultHandlers,
	mockWorkerUpload,
	seedBuildDelegate,
	buildOutputRootConfig,
	workerConfig,
} from "./helpers.js";

vi.mock("../../../lib/deploy-context.js", () => ({
	createDeployContext: (authToken: string) =>
		createMockDeployContext(authToken),
}));

describe("cf deploy — error handling", () => {
	setupMsw();
	runInTempDir();
	const output = mockOutputStreams();

	beforeEach(async () => {
		vi.stubEnv("CLOUDFLARE_API_TOKEN", "test-api-token");
		vi.stubEnv("CLOUDFLARE_ACCOUNT_ID", ACCOUNT_ID);
		mockDefaultHandlers();
		await seedBuildDelegate();
	});

	it("surfaces auth errors from the services check", async () => {
		// Override services check to return 401
		msw.use(
			http.get(
				"*/accounts/:accountId/workers/services/:scriptName",
				() =>
					HttpResponse.json(
						createFetchResult(null, false, [
							{ code: 10000, message: "Authentication error" },
						]),
						{ status: 401 }
					),
				{ once: true }
			)
		);
		mockWorkerUpload();

		await seed({
			".cloudflare/output/v1/config.json": buildOutputRootConfig(),
			".cloudflare/output/v1/workers/default/worker.config.json":
				workerConfig(),
			".cloudflare/output/v1/workers/default/bundle/index.js":
				"export default { fetch() { return new Response('ok'); } }",
		});

		const previousExitCode = process.exitCode;
		try {
			process.exitCode = 2;
			await expect(runCf(["deploy"])).rejects.toThrow();
			expect(process.exitCode).toBe(2);
		} finally {
			process.exitCode = previousExitCode;
		}
	});

	it("fails when upload returns an API error", async () => {
		// Override upload to return an error
		msw.use(
			http.put(
				"*/accounts/:accountId/workers/scripts/:scriptName",
				() =>
					HttpResponse.json(
						createFetchResult(null, false, [
							{
								code: 10021,
								message: "Script too large",
							},
						]),
						{ status: 400 }
					),
				{ once: true }
			)
		);

		await seed({
			".cloudflare/output/v1/config.json": buildOutputRootConfig(),
			".cloudflare/output/v1/workers/default/worker.config.json":
				workerConfig(),
			".cloudflare/output/v1/workers/default/bundle/index.js":
				"export default { fetch() { return new Response('ok'); } }",
		});

		await expect(runCf(["deploy"])).rejects.toThrow();
	});

	it.each([
		{
			isPreview: false,
			status: 403,
			code: 10037,
			message: "You have exceeded the limit of 500 Workers on your account.",
			hint: undefined,
		},
		{
			isPreview: true,
			status: 403,
			code: 10037,
			message: "No more Workers can be created.",
			hint: undefined,
		},
		{
			isPreview: false,
			status: 403,
			code: 10000,
			message: "Forbidden",
			hint: "CLOUDFLARE_API_TOKEN takes precedence over OAuth. Check the token's permissions and account access.",
		},
		{
			isPreview: false,
			status: 401,
			code: 10037,
			message: "Unauthorized",
			hint: "Try running: cf auth login",
		},
	])(
		"reports upload $status/$code in both formats (Preview: $isPreview)",
		async ({ isPreview, status, code, message, hint }) => {
			const args = isPreview
				? ["previews", "deploy", "--preview-name", "test"]
				: ["deploy"];
			const uploadError = () =>
				HttpResponse.json(createFetchResult(null, false, [{ code, message }]), {
					status,
				});
			const workerNotFound = () =>
				HttpResponse.json(
					createFetchResult(null, false, [
						{ code: 10007, message: "Worker not found" },
					]),
					{ status: 404 }
				);
			msw.use(
				http.get(
					"*/accounts/:id/workers/scripts/:worker/settings",
					workerNotFound
				),
				http.put("*/accounts/:id/workers/scripts/:worker", uploadError),
				http.get(
					"*/accounts/:id/workers/workers/:worker/previews/test",
					workerNotFound
				),
				http.post("*/accounts/:id/workers/workers", uploadError)
			);
			await seed({
				".cloudflare/output/v1/config.json": buildOutputRootConfig({
					buildContext: { isPreview },
				}),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig(),
				".cloudflare/output/v1/workers/default/bundle/index.js":
					"export default { fetch() { return new Response('ok'); } }",
			});

			const failure = await runCf([...args, "--prebuilt", "--quiet"]).catch(
				(error: unknown) => error
			);
			expect(failure).toMatchObject({ status, code });
			const { error } = JSON.parse(
				String(output.getAndClearErr().split("\n").at(-1))
			);
			expect(error).toMatchObject({
				status,
				errors: [{ code, message: expect.stringContaining(message) }],
			});
			expect(error.hint).toBe(hint);

			expect(handleError(failure)).toBe(failure);
			expect(output.err).toContain(`[${code}] ${message}`);
			if (hint && status === 403) {
				expect(output.err).toContain(
					"Check your permissions and access to this resource."
				);
			} else if (hint) {
				expect(output.err).toContain(hint);
			} else {
				expect(output.err).not.toContain("permissions");
			}
		}
	);

	it("fails when no build output exists", async () => {
		// Don't seed any build output
		await expect(runCf(["deploy"])).rejects.toThrow(/No Build Output found/i);
	});
});
