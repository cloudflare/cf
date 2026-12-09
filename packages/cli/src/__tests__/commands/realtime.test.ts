import { runInTempDir } from "@cloudflare/workers-utils/test-helpers";
import { http, HttpResponse } from "msw/http";
import {
	afterEach,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vite-plus/test";
import { server, setupMsw, TEST_BASE_URL } from "../helpers/msw.js";
import { runCf } from "../helpers/run-cf.js";

const ENV = {
	CLOUDFLARE_API_TOKEN: "test-token",
	CLOUDFLARE_API_BASE_URL: TEST_BASE_URL,
	CLOUDFLARE_ACCOUNT_ID: "test-account",
};

const resource = {
	uid: "resource-id",
	name: "test-resource",
	created: "2026-01-01T00:00:00Z",
	modified: "2026-01-01T00:00:00Z",
};

const cases = [
	{
		name: "SFU list",
		args: ["realtime", "sfu", "apps", "list"],
		method: "GET",
		path: "/realtime/sfu_apps",
		result: [resource],
	},
	{
		name: "SFU get",
		args: ["realtime", "sfu", "apps", "get", "resource-id"],
		method: "GET",
		path: "/realtime/sfu_apps/resource-id",
		result: resource,
	},
	{
		name: "SFU create",
		args: ["realtime", "sfu", "apps", "create", "--name", "test-resource"],
		method: "POST",
		path: "/realtime/sfu_apps",
		result: { ...resource, secret: "one-time-secret" },
	},
	{
		name: "SFU update",
		args: [
			"realtime",
			"sfu",
			"apps",
			"update",
			"resource-id",
			"--name",
			"updated",
		],
		method: "PUT",
		path: "/realtime/sfu_apps/resource-id",
		result: { ...resource, name: "updated" },
	},
	{
		name: "SFU delete",
		args: ["realtime", "sfu", "apps", "delete", "resource-id", "--force"],
		method: "DELETE",
		path: "/realtime/sfu_apps/resource-id",
		result: resource,
	},
	{
		name: "TURN list",
		args: ["realtime", "turn", "keys", "list"],
		method: "GET",
		path: "/realtime/turn_keys",
		result: [resource],
	},
	{
		name: "TURN get",
		args: ["realtime", "turn", "keys", "get", "resource-id"],
		method: "GET",
		path: "/realtime/turn_keys/resource-id",
		result: resource,
	},
	{
		name: "TURN create",
		args: ["realtime", "turn", "keys", "create", "--name", "test-resource"],
		method: "POST",
		path: "/realtime/turn_keys",
		result: { ...resource, secret: "one-time-secret" },
	},
	{
		name: "TURN update",
		args: [
			"realtime",
			"turn",
			"keys",
			"update",
			"resource-id",
			"--name",
			"updated",
		],
		method: "PUT",
		path: "/realtime/turn_keys/resource-id",
		result: { ...resource, name: "updated" },
	},
	{
		name: "TURN delete",
		args: ["realtime", "turn", "keys", "delete", "resource-id", "--force"],
		method: "DELETE",
		path: "/realtime/turn_keys/resource-id",
		result: resource,
	},
] as const;

describe("cf realtime SFU and TURN routes", () => {
	runInTempDir();
	setupMsw();

	let logSpy: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
	});

	afterEach(() => {
		logSpy.mockRestore();
	});

	function stdout(): string {
		return logSpy.mock.calls
			.map((call: unknown[]) => String(call[0]))
			.join("\n");
	}

	it.each(cases)(
		"$name sends $method $path",
		async ({ args, method, path, result }) => {
			server.use(
				http.all(
					`${TEST_BASE_URL}/accounts/test-account${path}`,
					({ request }) => {
						expect(request.method).toBe(method);
						return HttpResponse.json({ success: true, result });
					}
				)
			);

			const { exitCode } = await runCf([...args], ENV);

			expect(exitCode).toBe(0);
		}
	);

	it.each(cases)(
		"$name dry-run reports $method $path without a request",
		async ({ args, method, path }) => {
			const { exitCode } = await runCf([...args, "--dry-run"], ENV);

			expect(exitCode).toBe(0);
			expect(stdout()).toContain(method);
			expect(stdout()).toContain(`/accounts/test-account${path}`);
		}
	);
});
