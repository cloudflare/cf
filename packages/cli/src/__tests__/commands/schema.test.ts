import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { apiErrorPermissions } from "../../commands/api-schema-help.js";
import { captureOutput } from "../helpers/capture-output.js";
import { runCf } from "../helpers/run-cf.js";
import { ApiError, rawResponse } from "#api";

describe("cf schema", () => {
	afterEach(() => vi.restoreAllMocks());

	it.each(["deployments", "versions"])(
		"reports alternative API token groups for workers %s list",
		async (resource) => {
			const output = captureOutput();
			await runCf(["schema", "workers", resource, "list"]);
			expect(JSON.parse(output.stdout()).permissions).toEqual({
				anyOf: expect.arrayContaining([
					"Workers Metadata Read-Only",
					"Workers Scripts Read",
				]),
			});
		}
	);

	it("omits permissions when the specification does not list them", async () => {
		const output = captureOutput();
		await runCf(["schema", "accounts", "list"]);
		expect(JSON.parse(output.stdout())).not.toHaveProperty("permissions");
	});

	it("does not attribute an account lookup failure to the target operation", () => {
		const error = new ApiError({
			statusCode: 403,
			rawResponse: rawResponse(
				new Response(null, { status: 403 }),
				"https://api.test/client/v4/accounts"
			),
		});
		expect(
			apiErrorPermissions(error, "workers deployments list")
		).toBeUndefined();
	});

	it.each(["create", "edit"])(
		"reports subscription %s events as an array of strings",
		async (subcommand) => {
			const output = captureOutput();
			await expect(
				runCf(["schema", "queues", "subscriptions", subcommand])
			).resolves.toEqual({ exitCode: 0 });
			const schema = JSON.parse(output.stdout()) as {
				requestBodyFields: unknown[];
			};
			expect(schema.requestBodyFields).toContainEqual(
				expect.objectContaining({
					name: "events",
					type: "array",
					items: { type: "string" },
				})
			);
		}
	);
});
