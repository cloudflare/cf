import { runInTempDir } from "@cloudflare/workers-utils/test-helpers";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { mockOutputStreams } from "../../helpers/capture-output.js";
import { runCf } from "../../helpers/run-cf.js";

vi.mock("@cloudflare/workers-auth", async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	resolveKeyProvider: () => ({ kind: "unsupported" }),
}));

const sharedAuth = vi.hoisted(() => ({
	activeProfile: "default",
	credentials: {
		oauth_token: "expired-token",
		refresh_token: "still-valid-refresh",
		expiration_time: "2000-01-01T00:00:00.000Z",
		scopes: ["account:read"],
	} as
		| {
				oauth_token?: string;
				refresh_token?: string;
				expiration_time?: string;
				scopes?: string[];
		  }
		| undefined,
	getOAuthTokenFromLocalState: vi.fn(),
	login: vi.fn(),
}));

vi.mock("@cloudflare/workers-auth/cf", async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	createCfAuth: () => ({
		setTemporaryAllowed: vi.fn(),
		setProfile: (profile: string) => {
			sharedAuth.activeProfile = profile;
		},
		getActiveProfile: () => sharedAuth.activeProfile,
		getCredentialStore: () => ({ path: () => "/test/auth.json" }),
		readAuthCredentials: () => sharedAuth.credentials,
		getOAuthTokenFromLocalState: sharedAuth.getOAuthTokenFromLocalState,
		login: sharedAuth.login,
		fetchAllAccounts: vi.fn(async () => []),
	}),
}));

function makeAuthServerUnreachableError(
	endpoint = "https://dash.cloudflare.com/oauth2/token"
): Error {
	const tlsErr = Object.assign(
		new Error("unable to get local issuer certificate"),
		{ code: "UNABLE_TO_GET_ISSUER_CERT_LOCALLY" }
	);
	const err = new Error(
		`Could not reach the Cloudflare auth server at ${endpoint} (UNABLE_TO_GET_ISSUER_CERT_LOCALLY).`,
		{ cause: new TypeError("fetch failed", { cause: tlsErr }) }
	);
	err.name = "ErrorAuthServerUnreachable";
	return err;
}

function unwrapBox(text: string): string {
	return text.replace(/\n│ /g, " ");
}

describe("auth commands when the Cloudflare auth server is unreachable", () => {
	runInTempDir();
	const std = mockOutputStreams();

	beforeEach(() => {
		sharedAuth.activeProfile = "default";
		sharedAuth.credentials = {
			oauth_token: "expired-token",
			refresh_token: "still-valid-refresh",
			expiration_time: "2000-01-01T00:00:00.000Z",
			scopes: ["account:read"],
		};
		sharedAuth.getOAuthTokenFromLocalState.mockReset();
		sharedAuth.login.mockReset().mockResolvedValue(true);
		vi.stubEnv("CLOUDFLARE_API_TOKEN", undefined);
		vi.stubEnv("CF_API_TOKEN", undefined);
		vi.stubEnv("NODE_USE_SYSTEM_CA", undefined);
		vi.stubEnv("NODE_OPTIONS", undefined);
	});

	it("surfaces the reachability error in cf auth login instead of warning that tokens are invalid", async () => {
		const err = makeAuthServerUnreachableError();
		sharedAuth.getOAuthTokenFromLocalState.mockRejectedValue(err);

		await expect(runCf(["auth", "login", "--no-browser"])).rejects.toBe(err);

		expect(sharedAuth.getOAuthTokenFromLocalState).toHaveBeenCalledOnce();
		expect(sharedAuth.login).not.toHaveBeenCalled();
		const unwrapped = unwrapBox(std.err);
		expect(unwrapped).not.toContain("Existing tokens are invalid or expired");
		expect(unwrapped).toContain(
			"Could not reach the Cloudflare auth server at https://dash.cloudflare.com/oauth2/token (UNABLE_TO_GET_ISSUER_CERT_LOCALLY). Cause: unable to get local issuer certificate"
		);
		expect(unwrapped).toContain("NODE_EXTRA_CA_CERTS");
		expect(unwrapped).toContain("NODE_USE_SYSTEM_CA=1");
	});

	it("surfaces device-flow reachability errors with cause and hint in cf auth login", async () => {
		sharedAuth.credentials = undefined;
		const deviceErr = makeAuthServerUnreachableError(
			"https://dash.cloudflare.com/oauth2/device/auth"
		);
		sharedAuth.login.mockRejectedValue(deviceErr);

		await expect(runCf(["auth", "login", "--no-browser"])).rejects.toBe(
			deviceErr
		);

		const unwrapped = unwrapBox(std.err);
		expect(unwrapped).toContain(
			"Could not reach the Cloudflare auth server at https://dash.cloudflare.com/oauth2/device/auth (UNABLE_TO_GET_ISSUER_CERT_LOCALLY). Cause: unable to get local issuer certificate"
		);
		expect(unwrapped).toContain("NODE_EXTRA_CA_CERTS");
		expect(unwrapped).toContain("NODE_USE_SYSTEM_CA=1");
	});

	it("surfaces the reachability error in cf auth whoami instead of reporting Not authenticated", async () => {
		const err = makeAuthServerUnreachableError();
		sharedAuth.getOAuthTokenFromLocalState.mockRejectedValue(err);

		await expect(runCf(["auth", "whoami", "--no-json"])).rejects.toBe(err);

		expect(sharedAuth.getOAuthTokenFromLocalState).toHaveBeenCalledOnce();
		expect(std.out).toBe("");
		const unwrapped = unwrapBox(std.err);
		expect(unwrapped).not.toContain("Not authenticated");
		expect(unwrapped).toContain(
			"Could not reach the Cloudflare auth server at https://dash.cloudflare.com/oauth2/token (UNABLE_TO_GET_ISSUER_CERT_LOCALLY). Cause: unable to get local issuer certificate"
		);
		expect(unwrapped).toContain("NODE_EXTRA_CA_CERTS");
		expect(unwrapped).toContain("NODE_USE_SYSTEM_CA=1");
	});

	it("fails with the reachability error in cf auth whoami --json instead of reporting authenticated: false", async () => {
		const err = makeAuthServerUnreachableError();
		sharedAuth.getOAuthTokenFromLocalState.mockRejectedValue(err);

		await expect(runCf(["auth", "whoami", "--json"])).rejects.toBe(err);

		expect(std.out).toBe("");
		const unwrapped = unwrapBox(std.err);
		expect(unwrapped).toContain(
			"Could not reach the Cloudflare auth server at https://dash.cloudflare.com/oauth2/token (UNABLE_TO_GET_ISSUER_CERT_LOCALLY)."
		);
		expect(unwrapped).toContain("NODE_EXTRA_CA_CERTS");
		expect(unwrapped).toContain("NODE_USE_SYSTEM_CA=1");
	});
});
