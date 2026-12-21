import operation from "../../_operations/containers/applications/edit.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * edit command
 * @generated from apis/overlays/containers.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { compactBody, parseBody, parseObjectArray } from "#lib/body-parser.js";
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
				"$0 containers applications edit <application-id>\n\nModifies a single application by id. Durable Object-managed application settings are published to runtime metadata without creating deployments or rollouts. Top-level `observability` for these applications supports only `logs.enabled`. The supported fields depend on the existing application's scheduling policy. For scheduler-backed applications, changes that replace instance deployment configuration, including the image, require a rollout."
			)
			.positional("application-id", {
				type: "string",
				description:
					"An Application ID represents an identifier of an application.",
				demandOption: true,
			}),
		{
			"configuration-authorized-keys": {
				type: "string",
				description:
					'The configuration.authorized_keys field. Provide as a JSON array of objects. Shape: [{"public_key": string, "name"?: string}]. ? marks optional keys.',
			},
			"configuration-wrangler-ssh-enabled": {
				type: "boolean",
				description: "The configuration.wrangler_ssh.enabled field",
				defaultDescription: "true",
			},
			"configuration-wrangler-ssh-port": {
				type: "number",
				description: "The configuration.wrangler_ssh.port field",
				defaultDescription: "22",
			},
			"constraints-jurisdiction": {
				type: "string",
				description:
					'Restricts placement to datacenters in the selected jurisdiction. Choose "eu", "fedramp", or "us". When combined with regions, EU supports EEUR and WEUR while FedRAMP and US support ENAM and WNAM.',
			},
			"constraints-regions": {
				type: "string",
				array: true,
				description: "The constraints.regions field",
			},
			"max-instances": {
				type: "number",
				description:
					"Maximum number of instances that an autoscaling application can run.",
			},
			"observability-logs-enabled": {
				type: "boolean",
				description: "The observability.logs.enabled field",
				defaultDescription: "false",
			},
			"rollout-active-grace-period": {
				type: "number",
				description:
					"Grace period for active instances to stay alive before becoming eligible for shutdown signal due to a rollout, in seconds.\nDefaults to 0.\n",
				defaultDescription: "0",
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description:
					"Raw JSON request body (bypasses individual flags). Request body for modifying a Containers application without replacing its instances. Durable Object-managed applications support only top-level observability.logs.enabled. The other fields apply to scheduler-backed applications, where deployment configuration changes such as image, resource allocation, command, and environment variables require an application rollout. ",
			},
		}
	)
		.coerce(
			"configuration-wrangler-ssh-port",
			finiteNumber("--configuration-wrangler-ssh-port")
		)
		.coerce("max-instances", finiteNumber("--max-instances"))
		.coerce(
			"rollout-active-grace-period",
			finiteNumber("--rollout-active-grace-period")
		);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "edit <application-id>",
	describe: "Modify an application",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "containers applications edit",
				classification: {
					safeFlags: [
						"configuration-wrangler-ssh-enabled",
						"observability-logs-enabled",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf containers applications edit",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PATCH",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/containers/applications/${argv["application-id"] == null ? "<application-id>" : encodeURIComponent(String(argv["application-id"]))}`,
						pathParams: {
							"application-id": String(argv["application-id"] ?? ""),
						},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										configuration: {
											authorized_keys: parseObjectArray(
												argv["configuration-authorized-keys"],
												"configuration-authorized-keys"
											),
											wrangler_ssh: {
												enabled: argv["configuration-wrangler-ssh-enabled"],
												port: argv["configuration-wrangler-ssh-port"],
											},
										},
										constraints: {
											jurisdiction: argv["constraints-jurisdiction"],
											regions: argv["constraints-regions"],
										},
										max_instances: argv["max-instances"],
										observability: {
											logs: {
												enabled: argv["observability-logs-enabled"],
											},
										},
										rollout_active_grace_period:
											argv["rollout-active-grace-period"],
									}),
					});
					return;
				}
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);
				const accountId = argv.local ? LOCAL_ACCOUNT_ID : await getAccountId();
				argv.accountId = accountId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							application_id: argv["application-id"],
						})
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					configuration: {
						authorized_keys: parseObjectArray(
							argv["configuration-authorized-keys"],
							"configuration-authorized-keys"
						),
						wrangler_ssh: {
							enabled: argv["configuration-wrangler-ssh-enabled"],
							port: argv["configuration-wrangler-ssh-port"],
						},
					},
					constraints: {
						jurisdiction: argv["constraints-jurisdiction"],
						regions: argv["constraints-regions"],
					},
					max_instances: argv["max-instances"],
					observability: {
						logs: {
							enabled: argv["observability-logs-enabled"],
						},
					},
					rollout_active_grace_period: argv["rollout-active-grace-period"],
				});
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						application_id: argv["application-id"],
					})
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
