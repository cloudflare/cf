import { chmodSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { writeAuthConfigFile } from "@cloudflare/workers-auth/cf";
import {
	mockConsoleMethods,
	runInTempDir,
} from "@cloudflare/workers-utils/test-helpers";
import { describe, expect, it } from "vite-plus/test";
import { getAuthToken } from "../../../lib/auth-token.js";
import { getConfigPath } from "../../../lib/oauth/index.js";
import { setupMsw } from "../../helpers/msw.js";
import { runCf } from "../../helpers/run-cf.js";

/**
 * Stored credentials that cf is not allowed to see (for example a sandbox that
 * blocks reads under ~/.config) must not be reported as "not logged in".
 */
describe("unreachable credentials directory", () => {
	runInTempDir();
	setupMsw();
	const std = mockConsoleMethods();

	function storeCredentials(): string {
		writeAuthConfigFile({
			oauth_token: "stored-oauth-token",
			expiration_time: "2999-01-01T00:00:00.000Z",
		});
		return dirname(getConfigPath());
	}

	/** The credentials directory's path can no longer be checked (ENOTDIR). */
	function makeUncheckable(): void {
		const directory = storeCredentials();
		rmSync(directory, { recursive: true });
		writeFileSync(directory, "not a directory");
	}

	/** Remove every permission from the directory, as a sandbox would. */
	function makePermissionDenied(): void {
		chmodSync(storeCredentials(), 0o000);
	}

	function restorePermissions(): void {
		const directory = dirname(getConfigPath());
		chmodSync(directory, 0o700);
	}

	async function whoami(): Promise<string> {
		let thrown = "";
		try {
			await runCf(["auth", "whoami"], { CLOUDFLARE_API_TOKEN: undefined });
		} catch (error) {
			thrown = String(error);
		}
		return [std.out, std.err, thrown].join("\n");
	}

	it("whoami does not report 'Not logged in' when the credentials path can't be checked", async () => {
		makeUncheckable();

		expect(await whoami()).not.toContain("Not logged in");
	});

	it("getAuthToken does not report missing credentials when the credentials path can't be checked", async () => {
		makeUncheckable();
		const previous = process.env.CLOUDFLARE_API_TOKEN;
		delete process.env.CLOUDFLARE_API_TOKEN;
		try {
			await expect(getAuthToken()).rejects.not.toThrow(
				/No authentication token found/
			);
		} finally {
			if (previous !== undefined) {
				process.env.CLOUDFLARE_API_TOKEN = previous;
			}
		}
	});

	// Permission bits don't restrict root, and Windows ignores them.
	const canRestrictAccess =
		process.platform !== "win32" && process.getuid?.() !== 0;

	it.skipIf(!canRestrictAccess)(
		"whoami does not report 'Not logged in' when the credentials directory is unreadable",
		async () => {
			makePermissionDenied();
			try {
				expect(await whoami()).not.toContain("Not logged in");
			} finally {
				restorePermissions();
			}
		}
	);
});
