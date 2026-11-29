import {
	mockConsoleMethods,
	runInTempDir,
	seed,
} from "@cloudflare/workers-utils/test-helpers";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { setupMsw } from "../helpers/msw.js";
import { runCf } from "../helpers/run-cf.js";
import {
	buildOutputRootConfig,
	recordRequests,
	workerConfig,
} from "./deploy/helpers.js";

// cloudflare/cf#822: the rc.6 release note says `cf previews deploy` rejects a
// CLOUDFLARE_ACCOUNT_ID that differs from the Build Output's accountId before
// making any API requests, "including with `--dry-run`".
describe("cf previews deploy account conflict", () => {
	setupMsw();
	runInTempDir();
	mockConsoleMethods();

	beforeEach(() => {
		vi.stubEnv("CLOUDFLARE_API_TOKEN", "test-api-token");
		vi.stubEnv("CLOUDFLARE_ACCOUNT_ID", "env-account");
	});

	it.each([{ flags: [] }, { flags: ["--dry-run"] }])(
		"rejects a different CLOUDFLARE_ACCOUNT_ID before API requests with --prebuilt $flags",
		async ({ flags }) => {
			const requests = recordRequests();
			await seed({
				".cloudflare/output/v1/config.json": buildOutputRootConfig({
					buildContext: { isPreview: true },
					settings: { accountId: "built-account" },
				}),
				".cloudflare/output/v1/workers/default/worker.config.json":
					workerConfig(),
				".cloudflare/output/v1/workers/default/bundle/index.js":
					"export default { fetch() { return new Response('ok'); } }",
			});

			await expect(
				runCf([
					"previews",
					"deploy",
					"--prebuilt",
					"--preview-name",
					"repro",
					...flags,
				])
			).rejects.toThrow(
				'The Build Output targets account "built-account", but `CLOUDFLARE_ACCOUNT_ID` is "env-account" in your environment.'
			);

			expect(requests).toEqual([]);
		}
	);
});
