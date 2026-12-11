import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { captureOutput } from "../helpers/capture-output.js";
import { runCf } from "../helpers/run-cf.js";

describe("cf schema", () => {
	afterEach(() => vi.restoreAllMocks());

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
