import {
	mockConsoleMethods,
	runInTempDir,
	seed,
} from "@cloudflare/workers-utils/test-helpers";
import {
	afterEach,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vite-plus/test";
import { createMockDeployContext } from "../helpers/mock-deploy-context.js";
import { setupMsw } from "../helpers/msw.js";
import { runCf } from "../helpers/run-cf.js";
import {
	buildOutputRootConfig,
	mockDefaultHandlers,
	recordRequests,
	workerConfig,
} from "./deploy/helpers.js";

vi.mock("../../lib/deploy-context.js", () => ({
	createDeployContext: (authToken: string) =>
		createMockDeployContext(authToken),
}));

describe("cf previews deploy --dry-run", () => {
	setupMsw();
	runInTempDir();
	mockConsoleMethods();

	afterEach(() => {
		vi.restoreAllMocks();
	});
	beforeEach(() => {
		vi.stubEnv("CLOUDFLARE_API_TOKEN", "test-api-token");
		mockDefaultHandlers();
	});

	it.each([{ flags: [] }, { flags: ["--dry-run"] }])(
		"rejects a different CLOUDFLARE_ACCOUNT_ID before API requests with --prebuilt $flags",
		async ({ flags }) => {
			vi.stubEnv("CLOUDFLARE_ACCOUNT_ID", "env-account");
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
					"feature",
					...flags,
				])
			).rejects.toThrow(
				'The Build Output targets account "built-account", but `CLOUDFLARE_ACCOUNT_ID` is "env-account" in your environment.'
			);

			expect(requests).toEqual([]);
		}
	);
});
