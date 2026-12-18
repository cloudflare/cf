import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * profile command
 * @generated from apis/overlays/workers.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId, getWorkerName } from "#lib/auth.js";
import { compactBody, parseBody, setNestedValue } from "#lib/body-parser.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import {
	fetchRawBytes,
	previewRawRequest,
	writeRawOutput,
} from "#lib/raw-fetch.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 workers previews deployments profile <deployment-id>\n\nCaptures a CPU or heap profile from a recently active isolate running the specified Preview deployment. This endpoint requires the Worker Preview profiling feature to be enabled for the account. If the deployment's bundle is identical to another deployed Worker version in the account, the profile may be captured from an isolate running that version."
		)
		.positional("deployment-id", {
			type: "string",
			description:
				'Identifier for the deployment, which can be a UUID, a UUID prefix (minimum length 8), or the literal "latest" to select the most recently created deployment.',
			demandOption: true,
		})
		.option("worker", {
			type: "string",
			alias: ["script-name", "worker-id"],
			description: "Identifies the Worker by ID or name.",
		})
		.option("preview-id", {
			type: "string",
			description:
				"Identifier for the Preview, which can be ID, slug, or URL-encoded name.",
			demandOption: true,
		})
		.option("actor-id", {
			type: "string",
			description:
				"Identifies the exact Durable Object actor to profile. Must be specified together with namespace_id. The actor must currently be active and running the requested version.",
		})
		.option("duration-ms", {
			type: "number",
			description: "Profile duration in milliseconds.",
		})
		.coerce("duration-ms", finiteNumber("--duration-ms"))
		.option("namespace-id", {
			type: "string",
			description:
				"Identifies the Durable Object namespace containing the actor to profile. Must be specified together with actor_id.",
		})
		.option("profile-type", {
			type: "string",
			description: "The profile_type field",
			choices: ["cpu", "heap"],
			default: "cpu",
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		})
		.option("body", {
			type: "string",
			description: "Raw JSON request body (bypasses individual flags)",
		})
		.option("text", {
			type: "boolean",
			description:
				"Decode the response body as UTF-8 text instead of writing raw bytes",
			default: false,
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "profile <deployment-id>",
	describe: "Profile Preview Deployment",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "workers previews deployments profile",
				classification: {
					safeFlags: ["profile-type", "dry-run", "text"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const scriptName = await getWorkerName({
					scriptName: argv["worker"],
					quiet: argv["quiet"] as boolean | undefined,
				});
				argv["worker"] = scriptName;
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["duration-ms"] === undefined) {
						throw new Error(
							"--duration-ms is required (or pass --body with this field set)."
						);
					}
				};
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					if (argv.dryRun) {
						await previewRawRequest(
							`/accounts/${accountId}/workers/workers/${encodeURIComponent(scriptName)}/previews/${encodeURIComponent(String(argv["preview-id"]))}/deployments/${encodeURIComponent(String(argv["deployment-id"]))}/profile`,
							{
								method: "POST",
								local: argv.local === true,
								persistTo: argv.persistTo as string | undefined,
								body: JSON.stringify(bodyData),
								contentType: "application/json",
							},
							{
								command: "cf workers previews deployments profile",
								path: "/accounts/{account_id}/workers/workers/{worker_id}/previews/{preview_id}/deployments/{deployment_id}/profile",
								pathParams: {
									worker_id: "worker",
									preview_id: "preview-id",
									deployment_id: "deployment-id",
								},
							}
						);
						return;
					}
					const __cfRawBytes = await withProgress(`Creating`, async () =>
						fetchRawBytes(
							`/accounts/${accountId}/workers/workers/${encodeURIComponent(scriptName)}/previews/${encodeURIComponent(String(argv["preview-id"]))}/deployments/${encodeURIComponent(String(argv["deployment-id"]))}/profile`,
							{
								method: "POST",
								local: argv.local === true,
								persistTo: argv.persistTo as string | undefined,
								body: JSON.stringify(bodyData),
								contentType: "application/json",
							}
						)
					);
					writeRawOutput(
						argv.text === true ? __cfRawBytes.toString("utf-8") : __cfRawBytes
					);
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData: Record<string, unknown> = {};
				if (argv["actor-id"] !== undefined)
					setNestedValue(bodyData, ["actor_id"], argv["actor-id"]);
				if (argv["duration-ms"] !== undefined)
					setNestedValue(bodyData, ["duration_ms"], argv["duration-ms"]);
				if (argv["namespace-id"] !== undefined)
					setNestedValue(bodyData, ["namespace_id"], argv["namespace-id"]);
				if (argv["profile-type"] !== undefined)
					setNestedValue(bodyData, ["profile_type"], argv["profile-type"]);
				if (argv.dryRun) {
					await previewRawRequest(
						`/accounts/${accountId}/workers/workers/${encodeURIComponent(scriptName)}/previews/${encodeURIComponent(String(argv["preview-id"]))}/deployments/${encodeURIComponent(String(argv["deployment-id"]))}/profile`,
						{
							method: "POST",
							local: argv.local === true,
							persistTo: argv.persistTo as string | undefined,
							body: Object.keys(bodyData).length > 0 ? bodyData : undefined,
						},
						{
							command: "cf workers previews deployments profile",
							path: "/accounts/{account_id}/workers/workers/{worker_id}/previews/{preview_id}/deployments/{deployment_id}/profile",
							pathParams: {
								worker_id: "worker",
								preview_id: "preview-id",
								deployment_id: "deployment-id",
							},
						}
					);
					return;
				}
				const __cfRawBytes = await withProgress(`Creating`, async () =>
					fetchRawBytes(
						`/accounts/${accountId}/workers/workers/${encodeURIComponent(scriptName)}/previews/${encodeURIComponent(String(argv["preview-id"]))}/deployments/${encodeURIComponent(String(argv["deployment-id"]))}/profile`,
						{
							method: "POST",
							local: argv.local === true,
							persistTo: argv.persistTo as string | undefined,
							body: Object.keys(bodyData).length > 0 ? bodyData : undefined,
						}
					)
				);
				writeRawOutput(
					argv.text === true ? __cfRawBytes.toString("utf-8") : __cfRawBytes
				);
				return;
			}
		),
};

export default command;
