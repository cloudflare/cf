import { writeAuthConfigFile } from "@cloudflare/workers-auth/cf";
import { runInTempDir } from "@cloudflare/workers-utils/test-helpers";
import { http, HttpResponse } from "msw/http";
import { beforeEach, describe, expect, it } from "vite-plus/test";
import { mockOutputStreams } from "../../helpers/capture-output.js";
import { server, setupMsw, TEST_BASE_URL } from "../../helpers/msw.js";
import { runCf } from "../../helpers/run-cf.js";

const catalogue = [
	{ id: "d1.read", name: "D1 Read", category: "developer_platform" },
	{ id: "queues.read", name: "Queues Read", category: "developer_platform" },
	{ id: "dns.read", name: "DNS Read", category: "dns_and_zones" },
];

const env = { CLOUDFLARE_API_BASE_URL: TEST_BASE_URL };
const agentEnv = { ...env, AI_AGENT: "test-agent" };
const available = ["auth", "scopes", "--available"];

function writeScopes(scopes?: string[], profile?: string): void {
	writeAuthConfigFile(
		{
			oauth_token: "oauth-token",
			refresh_token: "refresh-token",
			expiration_time: new Date(Date.now() + 3_600_000).toISOString(),
			...(scopes && { scopes }),
		},
		profile
	);
}

describe("cf auth scopes", () => {
	runInTempDir();
	setupMsw();
	const std = mockOutputStreams();
	let catalogueRequests = 0;

	beforeEach(() => {
		catalogueRequests = 0;
		writeScopes(["openid", "d1:write", "d1.read", "queues.read", "dns.read"]);
		server.use(
			http.get(`${TEST_BASE_URL}/oauth/scopes`, () => {
				catalogueRequests++;
				return HttpResponse.json({
					success: true,
					errors: [],
					messages: [],
					result: catalogue,
				});
			})
		);
	});

	it("compares exact requestable IDs offline, normalizing only the search term", async () => {
		writeScopes(["workers_scripts:write", "workers-scripts.custom"], "work");
		await runCf(
			[...available, "--profile", "work", "--filter", "WORKERS_SCRIPTS"],
			agentEnv
		);
		expect(JSON.parse(std.out)).toEqual([
			{ scope: "workers-scripts.bind", granted: false },
			{ scope: "workers-scripts.read", granted: false },
			{ scope: "workers-scripts.write", granted: false },
			{ scope: "workers_scripts:write", granted: true },
		]);
		expect(catalogueRequests).toBe(0);
	});

	it("shows ungranted scopes even if no product scopes were granted", async () => {
		writeScopes(["openid"]);
		await runCf([...available, "--filter", "workers-deployments"], agentEnv);
		expect(JSON.parse(std.out)).toEqual([
			{ scope: "workers_deployments:read", granted: false },
		]);
		expect(std.err).not.toContain("--scopes");
		expect(catalogueRequests).toBe(0);
	});

	it("forces a table for agents with --no-json", async () => {
		await runCf(
			[...available, "--filter", "user-api-tokens", "--no-json"],
			agentEnv
		);
		expect(std.out).toMatchInlineSnapshot(`
			"OAuth scope            Status for this login
			user-api-tokens.write  Not granted"
		`);
		expect(std.err).toContain(
			"cf auth login --scopes replaces your current grants. Include every scope you want to keep."
		);
		expect(catalogueRequests).toBe(0);
	});

	it("suggests requesting missing scopes for the selected profile", async () => {
		writeScopes(["workers-scripts.read"], "work");
		const args = [...available, "--profile", "work", "--no-json", "--filter"];
		await runCf([...args, "workers-scripts.read"], env);
		expect(std.getAndClearErr()).not.toContain("--scopes");
		await runCf([...args, "workers-scripts."], env);
		expect(std.err).toContain("cf auth create work --scopes");
	});

	it("supports explicit JSON when filtering by product", async () => {
		await runCf([...available, "dns", "--filter", "dns.read", "--json"], env);
		expect(JSON.parse(std.out)).toEqual([{ scope: "dns.read", granted: true }]);
	});

	it.each(["--json", "--no-json"])(
		"requires --available for %s",
		async (flag) => {
			await expect(runCf(["auth", "scopes", flag], env)).rejects.toThrow(
				`${flag} requires --available`
			);
			expect(catalogueRequests).toBe(0);
		}
	);

	it("does not infer grants from an overridden OAuth profile", async () => {
		await runCf([...available, "--filter", "dns.read"], {
			...agentEnv,
			CLOUDFLARE_API_TOKEN: "test-token",
		});
		expect(JSON.parse(std.out)).toEqual([{ scope: "dns.read", granted: null }]);
		expect(std.err).toContain(
			"Using CLOUDFLARE_API_TOKEN. OAuth grants do not apply."
		);
		expect(catalogueRequests).toBe(0);
	});

	it("explains the active API token once instead of repeating unknown grants", async () => {
		await runCf([...available, "--filter", "workers-scripts.", "--no-json"], {
			...env,
			CF_API_TOKEN: "test-token",
		});
		expect(std.err).toContain("Using CF_API_TOKEN. OAuth grants do not apply.");
		expect(std.err).not.toContain("--scopes");
		expect(std.out).toMatchInlineSnapshot(`
			"Available OAuth scopes
			workers-scripts.bind
			workers-scripts.read
			workers-scripts.write"
		`);
	});

	it("omits the login column only when the grant is unknown, not empty", async () => {
		const args = [...available, "--filter", "dns.read", "--no-json"];
		writeScopes();
		await runCf(args, env);
		expect(std.getAndClearOut()).toBe("Available OAuth scopes\ndns.read");
		expect(std.err).toContain("This login didn't record its scopes.");
		writeScopes([]);
		await runCf(args, env);
		expect(std.out).toMatch(/dns\.read +Not granted/);
	});

	it("distinguishes missing scope information from a known empty grant", async () => {
		writeScopes();
		await runCf([...available, "--filter", "user-api-tokens"], agentEnv);
		expect(JSON.parse(std.getAndClearOut())).toEqual([
			{ scope: "user-api-tokens.write", granted: null },
		]);
		writeScopes([]);
		await runCf([...available, "--filter", "user-api-tokens"], agentEnv);
		expect(JSON.parse(std.out)).toEqual([
			{ scope: "user-api-tokens.write", granted: false },
		]);
	});

	it("uses the catalogue for product filtering, not as the source of requestable IDs", async () => {
		writeScopes(["openid"]);
		server.use(
			http.get(`${TEST_BASE_URL}/oauth/scopes`, () =>
				HttpResponse.json({
					success: true,
					result: [
						...catalogue,
						{ id: "d1.custom", category: "developer_platform" },
					],
				})
			)
		);
		await runCf([...available, "developer", "--filter", "d1"], agentEnv);
		expect(JSON.parse(std.out)).toEqual([{ scope: "d1.read", granted: false }]);
	});

	it.each(["--json", "--no-json"])(
		"points to --filter for an unknown product area with %s",
		async (flag) => {
			await expect(runCf([...available, "d1", flag], env)).rejects.toThrow(
				'No product area matches "d1". Run cf auth scopes --available --filter d1'
			);
			expect(std.out).toBe("");
		}
	);

	it("returns an empty array when a known area has no matching IDs", async () => {
		await runCf([...available, "developer", "--filter", "dns"], agentEnv);
		expect(JSON.parse(std.out)).toEqual([]);
	});

	it("explains a rejected login when product filtering needs the catalogue", async () => {
		server.use(
			http.get(
				`${TEST_BASE_URL}/oauth/scopes`,
				() => new HttpResponse(null, { status: 403 })
			)
		);
		await expect(runCf([...available, "developer"], agentEnv)).rejects.toThrow(
			/your login was rejected.*cf auth login --force.*cf auth scopes --available --filter/
		);
		expect(std.out).toBe("");
	});

	it("explains insufficient API token permissions when product filtering fails", async () => {
		server.use(
			http.get(
				`${TEST_BASE_URL}/oauth/scopes`,
				() => new HttpResponse(null, { status: 403 })
			)
		);
		await expect(
			runCf([...available, "developer"], {
				...agentEnv,
				CLOUDFLARE_API_TOKEN: "test-token",
			})
		).rejects.toThrow("check your API token permissions");
		expect(std.out).toBe("");
	});

	it("returns an empty array for a filter with no requestable IDs", async () => {
		await runCf([...available, "--filter", "not-a-scope"], agentEnv);
		expect(JSON.parse(std.out)).toEqual([]);
	});

	it("summarizes granted scopes by catalogue category", async () => {
		await runCf(["auth", "scopes"], env);

		expect(std.out).toMatch(/Developer Platform +2\/\d+/);
		expect(std.out).toMatch(/DNS & Zones +1\/\d+/);
		expect(std.out).toMatch(/Uncategorized +1\/\d+/);
		expect(std.err).toContain("cf auth scopes <product>");
		expect(std.out).not.toContain("d1");
	});

	it("reuses the cached catalogue", async () => {
		await runCf(["auth", "scopes"], env);
		await runCf(["auth", "scopes", "--all"], env);

		expect(catalogueRequests).toBe(1);
	});

	it("shows one product's permissions, narrowed by --filter", async () => {
		await runCf(["auth", "scopes", "developer", "--filter", "d1"], env);

		expect(std.out).toMatch(/d1 +read/);
		expect(std.out).not.toContain("queues");
		expect(std.out).not.toContain("DNS");
		expect(std.out).not.toContain("write");
	});

	it("shows every product's permissions with --all", async () => {
		await runCf(["auth", "scopes", "--all"], env);

		expect(std.out).toMatch(/Developer Platform[^\n]*\n {2}d1 +read/);
		expect(std.out).toMatch(/dns +read/);
		expect(std.out).toMatch(/Uncategorized[^\n]*\n {2}d1 +write/);
	});

	it("lists scopes ungrouped when the catalogue can't be loaded", async () => {
		server.use(
			http.get(`${TEST_BASE_URL}/oauth/scopes`, () =>
				HttpResponse.json(
					{ success: false, errors: [{ code: 10000, message: "boom" }] },
					{ status: 500 }
				)
			)
		);

		await runCf(["auth", "scopes"], env);

		expect(std.err).toContain("Couldn't load Cloudflare's scope catalogue");
		expect(std.out.split("\n")).toEqual([
			"openid",
			"d1:write",
			"d1.read",
			"queues.read",
			"dns.read",
		]);
	});

	it("explains that an API token has no OAuth scopes", async () => {
		await runCf(["auth", "scopes"], { CLOUDFLARE_API_TOKEN: "test-token" });

		expect(std.err).toContain("CLOUDFLARE_API_TOKEN is set");
	});

	it("says when no product scopes are granted", async () => {
		writeScopes(["openid", "offline_access"]);

		await runCf(["auth", "scopes"], env);

		expect(std.out).toBe("");
		expect(std.err).toContain("No product scopes granted.");
		expect(std.err).not.toContain("cf auth scopes <product>");
		expect(catalogueRequests).toBe(0);
	});

	it("points at --filter when no product area matches", async () => {
		await runCf(["auth", "scopes", "d1"], env);

		expect(std.out).toBe("");
		expect(std.err).toContain('No product area matches "d1".');
		expect(std.err).toContain("cf auth scopes --filter d1");
	});

	it("keeps the catalogue when an entry is malformed", async () => {
		server.use(
			http.get(`${TEST_BASE_URL}/oauth/scopes`, () =>
				HttpResponse.json({
					success: true,
					errors: [],
					messages: [],
					result: [
						...catalogue,
						{ id: "openid", name: "OpenID", category: null },
						{ name: "No id" },
					],
				})
			)
		);

		await runCf(["auth", "scopes"], env);

		expect(std.err).not.toContain("Couldn't load");
		expect(std.out).toMatch(/Developer Platform +2\/\d+/);
	});

	it("explains that the CF_API_TOKEN alias has no OAuth scopes", async () => {
		await runCf(["auth", "scopes"], { CF_API_TOKEN: "test-token" });

		expect(std.out).toBe("");
		expect(std.err).toContain("CLOUDFLARE_API_TOKEN is set");
		expect(catalogueRequests).toBe(0);
	});

	it("rejects --temporary-account", async () => {
		await expect(
			runCf(["auth", "scopes", "--temporary-account"], env)
		).rejects.toThrow("--temporary-account and --event-code are not supported");
		expect(catalogueRequests).toBe(0);
	});

	it("says when a login didn't record its scopes", async () => {
		writeScopes();

		await runCf(["auth", "scopes"], env);

		expect(std.err).not.toContain("Not logged in");
		expect(std.err).toContain("This login didn't record its scopes.");
	});

	it("points a named profile at cf auth create", async () => {
		writeScopes(["openid"], "work");

		await runCf(["auth", "scopes", "--profile", "work"], env);

		expect(std.err).toContain("cf auth create work");
		expect(std.err).not.toContain("cf auth login");
	});

	it("suggests logging in again when the catalogue fetch is rejected", async () => {
		server.use(
			http.get(`${TEST_BASE_URL}/oauth/scopes`, () =>
				HttpResponse.json(
					{ success: false, errors: [{ code: 10000, message: "denied" }] },
					{ status: 401 }
				)
			)
		);

		await runCf(["auth", "scopes"], env);

		expect(std.err).toContain("your login was rejected");
		expect(std.err).toContain("cf auth login --force");
		expect(std.err).not.toContain("CLOUDFLARE_API_TOKEN");
	});
});

describe("cf auth scopes before login", () => {
	runInTempDir();
	const std = mockOutputStreams();
	it("lists requestable scopes with unknown grants without signing in", async () => {
		await runCf([...available, "--filter", "workers-scripts.read"], agentEnv);
		expect(JSON.parse(std.out)).toEqual([
			{ scope: "workers-scripts.read", granted: null },
		]);
		expect(std.err).toContain("Not logged in");
	});
});
