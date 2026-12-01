import { runInTempDir } from "@cloudflare/workers-utils/test-helpers";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { captureOutput } from "../helpers/capture-output.js";
import { setupMsw, TEST_BASE_URL } from "../helpers/msw.js";
import { runCf } from "../helpers/run-cf.js";

// cloudflare/cf#859: an enum flag whose documented choices start with `@`
// (such as Vectorize's `@cf/...` presets) must accept those choices literally
// rather than reading them as `@path/to/file` tokens.
describe("enum flags with @-prefixed choices", () => {
	runInTempDir();
	setupMsw();
	afterEach(() => vi.restoreAllMocks());
	const env = {
		CI: "true",
		CF_SEND_TELEMETRY: "false",
		CLOUDFLARE_API_TOKEN: "test-token",
		CLOUDFLARE_ACCOUNT_ID: "test-account",
		CLOUDFLARE_API_BASE_URL: TEST_BASE_URL,
	};

	it.each([
		"@cf/baai/bge-small-en-v1.5",
		"@cf/baai/bge-base-en-v1.5",
		"@cf/baai/bge-large-en-v1.5",
	])("vectorize create accepts --index-config-preset %s", async (preset) => {
		const output = captureOutput();
		await runCf(
			[
				"vectorize",
				"create",
				"--name",
				"test-idx",
				"--index-config-preset",
				preset,
				"--dry-run",
			],
			env
		);
		const preview = JSON.parse(output.stdout()) as {
			body: Record<string, unknown>;
		};
		expect(preview.body).toMatchObject({
			name: "test-idx",
			config: { preset },
		});
	});
});
