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

const env = {
	CLOUDFLARE_API_TOKEN: "test-token",
	CLOUDFLARE_API_BASE_URL: TEST_BASE_URL,
	CLOUDFLARE_ACCOUNT_ID: "test-account",
	DO_NOT_TRACK: "1",
	NO_COLOR: "1",
};
const accountSubsUrl = `${TEST_BASE_URL}/accounts/test-account/subscriptions`;
const TEST_ZONE_ID = "00000000000000000000000000000001";
const zoneSubsUrl = `${TEST_BASE_URL}/zones/${TEST_ZONE_ID}/subscriptions`;

function success(result: unknown) {
	return HttpResponse.json({ success: true, result });
}

describe("cf accounts subscriptions create", () => {
	runInTempDir();
	setupMsw();
	let stderr: string;
	let stdout: string;

	beforeEach(() => {
		stderr = "";
		stdout = "";
		vi.spyOn(process.stderr, "write").mockImplementation((chunk) => {
			stderr += String(chunk);
			return true;
		});
		vi.spyOn(console, "log").mockImplementation((chunk) => {
			stdout += `${String(chunk)}\n`;
		});
	});

	afterEach(() => vi.restoreAllMocks());

	it("activates observability_paid alongside workers_paid when no observability subscription exists", async () => {
		const postedBodies: unknown[] = [];
		server.use(
			http.get(accountSubsUrl, () =>
				success([
					{
						id: "sub-workers",
						state: "Paid",
						rate_plan: { id: "workers_paid" },
					},
				])
			),
			http.post(accountSubsUrl, async ({ request }) => {
				const body = (await request.json()) as { rate_plan?: { id?: string } };
				postedBodies.push(body);
				return success({
					id:
						body.rate_plan?.id === "observability_paid"
							? "sub-obs"
							: "sub-workers",
					state: "Paid",
					rate_plan: body.rate_plan,
				});
			})
		);

		expect(
			await runCf(
				[
					"accounts",
					"subscriptions",
					"create",
					"--rate-plan-id",
					"workers_paid",
					"--frequency",
					"monthly",
				],
				env
			)
		).toEqual({ exitCode: 0 });

		expect(postedBodies).toEqual([
			{ frequency: "monthly", rate_plan: { id: "workers_paid" } },
			{ frequency: "monthly", rate_plan: { id: "observability_paid" } },
		]);
		expect(JSON.parse(stdout)).toMatchObject({
			id: "sub-workers",
			rate_plan: { id: "workers_paid" },
		});
	});

	it("skips observability_paid when observability_paid or observability_ent is already active", async () => {
		const postedBodies: unknown[] = [];
		server.use(
			http.get(accountSubsUrl, () =>
				success([
					{
						id: "sub-workers",
						state: "Paid",
						rate_plan: { id: "workers_paid" },
					},
					{
						id: "sub-obs-ent",
						state: "Paid",
						rate_plan: { id: "OBSERVABILITY_ENT" },
					},
				])
			),
			http.post(accountSubsUrl, async ({ request }) => {
				const body = await request.json();
				postedBodies.push(body);
				return success({
					id: "sub-workers",
					state: "Paid",
					rate_plan: { id: "workers_paid" },
				});
			})
		);

		expect(
			await runCf(
				[
					"accounts",
					"subscriptions",
					"create",
					"--rate-plan-id",
					"workers_paid",
				],
				env
			)
		).toEqual({ exitCode: 0 });

		expect(postedBodies).toEqual([{ rate_plan: { id: "workers_paid" } }]);
	});

	it("activates observability_paid when only an Expired observability subscription exists", async () => {
		const postedBodies: unknown[] = [];
		server.use(
			http.get(accountSubsUrl, () =>
				success([
					{
						id: "sub-obs-old",
						state: "Expired",
						rate_plan: { id: "observability_paid" },
					},
				])
			),
			http.post(accountSubsUrl, async ({ request }) => {
				const body = (await request.json()) as { rate_plan?: { id?: string } };
				postedBodies.push(body);
				return success({
					id:
						body.rate_plan?.id === "observability_paid"
							? "sub-obs"
							: "sub-workers",
					state: "Paid",
					rate_plan: body.rate_plan,
				});
			})
		);

		expect(
			await runCf(
				[
					"accounts",
					"subscriptions",
					"create",
					"--body",
					'{"rate_plan":{"id":"workers_paid"}}',
				],
				env
			)
		).toEqual({ exitCode: 0 });

		expect(postedBodies).toEqual([
			{ rate_plan: { id: "workers_paid" } },
			{ rate_plan: { id: "observability_paid" } },
		]);
	});

	it("does not check or create observability_paid for other rate plans", async () => {
		const getHandler = vi.fn(() => success([]));
		const postedBodies: unknown[] = [];
		server.use(
			http.get(accountSubsUrl, getHandler),
			http.post(accountSubsUrl, async ({ request }) => {
				const body = await request.json();
				postedBodies.push(body);
				return success({
					id: "sub-r2",
					state: "Paid",
					rate_plan: { id: "r2_paid" },
				});
			})
		);

		expect(
			await runCf(
				["accounts", "subscriptions", "create", "--rate-plan-id", "r2_paid"],
				env
			)
		).toEqual({ exitCode: 0 });

		expect(getHandler).not.toHaveBeenCalled();
		expect(postedBodies).toEqual([{ rate_plan: { id: "r2_paid" } }]);
	});

	it("does not bundle observability_paid for zone subscriptions", async () => {
		const getHandler = vi.fn(() => success([]));
		const postedBodies: unknown[] = [];
		server.use(
			http.get(accountSubsUrl, getHandler),
			http.post(zoneSubsUrl, async ({ request }) => {
				const body = await request.json();
				postedBodies.push(body);
				return success({
					id: "sub-zone",
					state: "Paid",
					rate_plan: { id: "workers_paid" },
				});
			})
		);

		expect(
			await runCf(
				[
					"accounts",
					"subscriptions",
					"create",
					"--zone",
					TEST_ZONE_ID,
					"--rate-plan-id",
					"workers_paid",
				],
				env
			)
		).toEqual({ exitCode: 0 });

		expect(getHandler).not.toHaveBeenCalled();
		expect(postedBodies).toEqual([{ rate_plan: { id: "workers_paid" } }]);
	});

	it("warns and still outputs workers_paid if observability_paid activation fails", async () => {
		server.use(
			http.get(accountSubsUrl, () => success([])),
			http.post(accountSubsUrl, async ({ request }) => {
				const body = (await request.json()) as { rate_plan?: { id?: string } };
				if (body.rate_plan?.id === "observability_paid") {
					return HttpResponse.json(
						{
							success: false,
							errors: [{ code: 10000, message: "Backend error" }],
						},
						{ status: 500 }
					);
				}
				return success({
					id: "sub-workers",
					state: "Paid",
					rate_plan: { id: "workers_paid" },
				});
			})
		);

		expect(
			await runCf(
				[
					"accounts",
					"subscriptions",
					"create",
					"--rate-plan-id",
					"workers_paid",
				],
				env
			)
		).toEqual({ exitCode: 0 });

		expect(JSON.parse(stdout)).toMatchObject({ id: "sub-workers" });
		expect(stderr).toContain("activating Observability Paid failed");
	});

	it("includes observability_paid companion in --dry-run output for workers_paid", async () => {
		expect(
			await runCf(
				[
					"accounts",
					"subscriptions",
					"create",
					"--rate-plan-id",
					"workers_paid",
					"--dry-run",
				],
				env
			)
		).toEqual({ exitCode: 0 });

		const preview = JSON.parse(stdout);
		expect(preview).toMatchObject({
			command: "cf accounts subscriptions create",
			method: "POST",
			body: { rate_plan: { id: "workers_paid" } },
			companionSubscriptions: [
				{
					method: "POST",
					body: { rate_plan: { id: "observability_paid" } },
				},
			],
		});
	});
});
