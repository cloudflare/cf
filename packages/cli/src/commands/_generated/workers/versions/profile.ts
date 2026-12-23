import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * profile command
 * @generated from apis/overlays/workers.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId, getWorkerName } from "#lib/auth.js";
import { compactBody, parseBody, setNestedValue } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import {
	fetchRawBytes,
	prepareRawRequest,
	writeRawOutput,
} from "#lib/raw-fetch.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 workers versions profile <version-id>\n\nCaptures a CPU or heap profile from a recently active isolate running the specified Worker version. This endpoint requires the Worker profiling feature to be enabled for the account."
			)
			.positional("version-id", {
				type: "string",
				description:
					'Identifies the version by UUID or UUID prefix with a minimum length of eight characters. Use "latest" to select the most recently created version, which may not be deployed. Use "latest-deployed" to profile a version in the active deployment. Versions are tried in order of traffic share until one has a loaded isolate.',
				demandOption: true,
			}),
		{
			worker: {
				type: "string",
				alias: ["script-name", "worker-id"],
				description: "Identifies the Worker by ID or name.",
			},
			"actor-id": {
				type: "string",
				description:
					"Identifies the exact Durable Object actor to profile. Must be specified together with namespace_id. The actor must currently be active and running the requested version.",
			},
			"duration-ms": {
				type: "number",
				description: "Profile duration in milliseconds.",
			},
			"namespace-id": {
				type: "string",
				description:
					"Identifies the Durable Object namespace containing the actor to profile. Must be specified together with actor_id.",
			},
			"profile-type": {
				type: "string",
				description: "The profile_type field",
				choices: ["cpu", "heap"],
				defaultDescription: '"cpu"',
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description: "Raw JSON request body (bypasses individual flags)",
			},
			text: {
				type: "boolean",
				description:
					"Decode the response body as UTF-8 text instead of writing raw bytes",
				default: false,
			},
		}
	).coerce("duration-ms", finiteNumber("--duration-ms"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "profile <version-id>",
	describe: "Profile Worker Version",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "workers versions profile",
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
						await formatDryRun({
							command: "cf workers versions profile",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: {
								worker: String(argv["worker"] ?? ""),
								"version-id": String(argv["version-id"] ?? ""),
							},
							request: await prepareRawRequest(
								`/accounts/${accountId}/workers/workers/${encodeURIComponent(scriptName)}/versions/${encodeURIComponent(String(argv["version-id"]))}/profile`,
								{
									method: "POST",
									local: argv.local === true,
									persistTo: argv.persistTo as string | undefined,
									body: JSON.stringify(bodyData),
									contentType: "application/json",
								}
							),
						});
						return;
					}
					const __cfRawBytes = await withProgress(`Creating`, async () =>
						fetchRawBytes(
							`/accounts/${accountId}/workers/workers/${encodeURIComponent(scriptName)}/versions/${encodeURIComponent(String(argv["version-id"]))}/profile`,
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
					await formatDryRun({
						command: "cf workers versions profile",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: {
							worker: String(argv["worker"] ?? ""),
							"version-id": String(argv["version-id"] ?? ""),
						},
						request: await prepareRawRequest(
							`/accounts/${accountId}/workers/workers/${encodeURIComponent(scriptName)}/versions/${encodeURIComponent(String(argv["version-id"]))}/profile`,
							{
								method: "POST",
								local: argv.local === true,
								persistTo: argv.persistTo as string | undefined,
								body: Object.keys(bodyData).length > 0 ? bodyData : undefined,
							}
						),
					});
					return;
				}
				const __cfRawBytes = await withProgress(`Creating`, async () =>
					fetchRawBytes(
						`/accounts/${accountId}/workers/workers/${encodeURIComponent(scriptName)}/versions/${encodeURIComponent(String(argv["version-id"]))}/profile`,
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
