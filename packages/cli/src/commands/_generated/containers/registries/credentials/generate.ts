import operation from "../../../_operations/containers/registries/credentials/generate.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * generate command
 * @generated from apis/overlays/containers.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 containers registries credentials generate <domain>\n\nGenerates credentials for accessing a configured container image registry."
			)
			.positional("domain", {
				type: "string",
				description: "The domain to get credentials for.",
				demandOption: true,
			}),
		{
			"expiration-minutes": {
				type: "number",
				description:
					"The number of minutes Cloudflare managed registry credentials stay valid, between 1 and 720 (12 hours). Required for managed registries. Cloudflare ignores this value for external registries.",
			},
			permissions: {
				type: "string",
				array: true,
				description:
					"The permissions for Cloudflare managed registry credentials. Required for managed registries. Cloudflare ignores this value for external registries.",
			},
			service: {
				type: "string",
				description:
					"A name for the workload that uses Cloudflare managed registry credentials, so that its credentials can be revoked together. Must be a single DNS label of at most 63 lowercase letters, digits, and hyphens. The `cf-` prefix is reserved. For external registries, Cloudflare validates the value and then ignores it.",
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description:
					"Raw JSON request body (bypasses individual flags). Specifies the configuration for the image registry credential to create. Cloudflare requires `permissions` and `expiration_minutes` for managed registries. For external registries, Cloudflare ignores all fields, and the registry provider determines the returned credentials' permissions and lifetime.",
			},
		}
	).coerce("expiration-minutes", finiteNumber("--expiration-minutes"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "generate <domain>",
	describe: "Generate a JWT to interact with the specified image registry.",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "containers registries credentials generate",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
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
							command: "cf containers registries credentials generate",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: { domain: String(argv["domain"] ?? "") },
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
								domain: argv["domain"],
							}),
						});
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							domain: argv["domain"],
						})
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					expiration_minutes: argv["expiration-minutes"],
					permissions: argv["permissions"],
					service: argv["service"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf containers registries credentials generate",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: { domain: String(argv["domain"] ?? "") },
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
							domain: argv["domain"],
						}),
					});
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						domain: argv["domain"],
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
