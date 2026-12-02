import operation from "../../_operations/containers/applications/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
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
import { resolveFileToken } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import {
	promptForRequiredEnumField,
	promptForRequiredField,
} from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			'$0 containers applications create\n\nCreate a Containers application. Use `scheduling_policy: "default"` for a scheduler-backed application. The Containers scheduler maintains the requested instance count and manages deployment configuration, placement, scaling, versions, and rollouts. Use `scheduling_policy: "durable_object"` for a Durable Object-managed application. Each Durable Object creates and manages the lifecycle of its container instance. Supply `name`, `scheduling_policy`, and `durable_objects`, with optional `configuration` and optional top-level `observability` settings. Deployment configuration, scaling, constraints, versions, and rollouts do not apply.'
		)
		.option("configuration-authorized-keys", {
			type: "string",
			description:
				'The configuration.authorized_keys field. Provide as a JSON array of objects or @path/to/file.json. Shape: [{"public_key": string, "name"?: string}]. ? marks optional keys.',
		})
		.option("configuration-command", {
			type: "string",
			array: true,
			description:
				"The command that runs when the container starts, passed to the entrypoint.\nYou can override this at run-time. If you override only the command,\nit gets passed to the default entrypoint specified in the image.",
		})
		.option("configuration-entrypoint", {
			type: "string",
			array: true,
			description:
				"The entry point for the container, specifying the executable to run when the container starts.\nYou can override this at run-time. If you do, the default command from the image is ignored.\nSpecify both entrypoint and command at run-time to completely replace the image defaults.",
		})
		.option("configuration-environment-variables", {
			type: "string",
			description:
				'Variant descriptions:\n- Container environment variables.\n- Container environment variables. Start options override matching application variable names. Provide as a JSON array of objects or @path/to/file.json. Shape: [{"name": string, "value": string}].',
		})
		.option("configuration-image", {
			type: "string",
			description:
				"Variant descriptions:\n- Image url.\n- Default image for a container started without an explicit image or guest snapshot.",
		})
		.option("configuration-instance-type", {
			type: "string",
			description:
				'Variant descriptions:\n- `lite`, `basic`, `standard-1`, `standard-2`, `standard-3`, `standard-4`: The instance type configures vCPU, memory, and disk.\n\n- "lite": 1/16 vCPU, 256 MiB memory, 2 GB disk\n- "basic": 1/4 vCPU, 1 GiB memory, 4 GB disk\n- "standard-1": 1/2 vCPU, 4 GiB memory, 8 GB disk\n- "standard-2": 1 vCPU, 6 GiB memory, 12 GB disk\n- "standard-3": 2 vCPU, 8 GiB memory, 16 GB disk\n- "standard-4": 4 vCPU, 12 GiB memory, 20 GB disk\n- `lite`, `basic`, `standard-1`, `standard-2`, `standard-3`, `standard-4`: Default resource allocation for a container started without an explicit instance.',
			choices: [
				"lite",
				"basic",
				"standard-1",
				"standard-2",
				"standard-3",
				"standard-4",
			],
		})
		.coerce("configuration-instance-type", (value) =>
			resolveFileToken(value, "configuration-instance-type", "text")
		)
		.option("configuration-observability-logs-enabled", {
			type: "boolean",
			description: "The configuration.observability.logs.enabled field",
		})
		.option("configuration-disk-size-mb", {
			type: "number",
			description: "The configuration.disk.size_mb field",
		})
		.option("configuration-memory-mib", {
			type: "number",
			description:
				"Default memory allocation, in MiB. Cannot be combined with instance_type.",
		})
		.option("configuration-vcpu", {
			type: "number",
			description:
				"Default vCPU allocation. Cannot be combined with instance_type.",
		})
		.option("configuration-wrangler-ssh-enabled", {
			type: "boolean",
			description: "The configuration.wrangler_ssh.enabled field",
		})
		.option("configuration-wrangler-ssh-port", {
			type: "number",
			description: "The configuration.wrangler_ssh.port field",
		})
		.option("constraints-jurisdiction", {
			type: "string",
			description:
				'Restricts placement to datacenters in the selected jurisdiction. Choose "eu", "fedramp", or "us". When combined with regions, EU supports EEUR and WEUR while FedRAMP and US support ENAM and WNAM.',
		})
		.option("constraints-regions", {
			type: "string",
			array: true,
			description: "The constraints.regions field",
		})
		.option("durable-objects-namespace-id", {
			type: "string",
			description:
				"The namespace ID of the durable object namespace to use for this application.",
		})
		.option("durable-objects-class-name", {
			type: "string",
			description: "The class name of the durable object.",
		})
		.option("durable-objects-script-name", {
			type: "string",
			description: "The script name where the durable object class is defined.",
		})
		.option("instances", {
			type: "number",
			description: "The initial number of deployments to create.",
		})
		.option("max-instances", {
			type: "number",
			description:
				"Sets the maximum number of instances that the application can run.",
		})
		.option("name", {
			type: "string",
			description: "The name for this application.",
		})
		.option("observability-logs-enabled", {
			type: "boolean",
			description: "The observability.logs.enabled field",
		})
		.option("rollout-active-grace-period", {
			type: "number",
			description:
				"Grace period for active instances to stay alive before becoming eligible for shutdown signal due to a rollout, in seconds.\nDefaults to 0.\n",
		})
		.option("scheduling-policy", {
			type: "string",
			description:
				"Variant descriptions:\n- `default`: Selects a scheduler-backed application. Use `default` when the Containers\nscheduler should maintain the requested number of instances and manage deployment\nconfiguration, placement, scaling, versions, and rollouts.\n- `durable_object`: Selects a Durable Object-managed application. Each Durable Object creates and\nmanages the lifecycle of its container instance. Configure application-wide\nobservability settings here. Deployment configuration, scaling, placement\nconstraints, versions, and rollouts do not apply.",
			choices: ["default", "durable_object"],
		})
		.coerce("scheduling-policy", (value) =>
			resolveFileToken(value, "scheduling-policy", "text")
		)
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		})
		.option("body", {
			type: "string",
			description:
				"Raw JSON request body (bypasses individual flags). Create a Containers application. Set \`scheduling_policy\` to \`default\` for a scheduler-backed application with deployment configuration, instance counts, constraints, versions, and rollouts. Set it to \`durable_object\` for a Durable Object-managed application where each Durable Object creates and manages the lifecycle of its container instance. For \`durable_object\` requests, supply \`name\`, \`scheduling_policy\`, and \`durable_objects\`, with optional \`configuration\` and top-level \`observability\` settings. ",
		})
		.conflicts("configuration-observability-logs-enabled", [
			"configuration-disk-size-mb",
			"configuration-memory-mib",
			"configuration-vcpu",
			"configuration-wrangler-ssh-enabled",
			"configuration-wrangler-ssh-port",
		])
		.implies("configuration-observability-logs-enabled", [
			"configuration-image",
			"instances",
			"max-instances",
		])
		.conflicts("configuration-disk-size-mb", [
			"configuration-observability-logs-enabled",
			"constraints-regions",
			"instances",
			"max-instances",
			"rollout-active-grace-period",
		])
		.conflicts("configuration-memory-mib", [
			"configuration-observability-logs-enabled",
			"constraints-regions",
			"instances",
			"max-instances",
			"rollout-active-grace-period",
		])
		.conflicts("configuration-vcpu", [
			"configuration-observability-logs-enabled",
			"constraints-regions",
			"instances",
			"max-instances",
			"rollout-active-grace-period",
		])
		.conflicts("configuration-wrangler-ssh-enabled", [
			"configuration-observability-logs-enabled",
			"constraints-regions",
			"instances",
			"max-instances",
			"rollout-active-grace-period",
		])
		.conflicts("configuration-wrangler-ssh-port", [
			"configuration-observability-logs-enabled",
			"constraints-regions",
			"instances",
			"max-instances",
			"rollout-active-grace-period",
		])
		.conflicts("constraints-regions", [
			"configuration-disk-size-mb",
			"configuration-memory-mib",
			"configuration-vcpu",
			"configuration-wrangler-ssh-enabled",
			"configuration-wrangler-ssh-port",
		])
		.implies("constraints-regions", [
			"configuration-image",
			"instances",
			"max-instances",
		])
		.conflicts("durable-objects-namespace-id", [
			"durable-objects-class-name",
			"durable-objects-script-name",
		])
		.conflicts("durable-objects-class-name", ["durable-objects-namespace-id"])
		.implies("durable-objects-class-name", ["durable-objects-script-name"])
		.conflicts("durable-objects-script-name", ["durable-objects-namespace-id"])
		.implies("durable-objects-script-name", ["durable-objects-class-name"])
		.conflicts("instances", [
			"configuration-disk-size-mb",
			"configuration-memory-mib",
			"configuration-vcpu",
			"configuration-wrangler-ssh-enabled",
			"configuration-wrangler-ssh-port",
		])
		.implies("instances", ["configuration-image", "max-instances"])
		.conflicts("max-instances", [
			"configuration-disk-size-mb",
			"configuration-memory-mib",
			"configuration-vcpu",
			"configuration-wrangler-ssh-enabled",
			"configuration-wrangler-ssh-port",
		])
		.implies("max-instances", ["configuration-image", "instances"])
		.conflicts("rollout-active-grace-period", [
			"configuration-disk-size-mb",
			"configuration-memory-mib",
			"configuration-vcpu",
			"configuration-wrangler-ssh-enabled",
			"configuration-wrangler-ssh-port",
		])
		.implies("rollout-active-grace-period", [
			"configuration-image",
			"instances",
			"max-instances",
		]);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create",
	describe: "Create a new application",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "containers applications create",
				classification: {
					safeFlags: [
						"configuration-instance-type",
						"configuration-observability-logs-enabled",
						"configuration-wrangler-ssh-enabled",
						"observability-logs-enabled",
						"scheduling-policy",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["name"] === undefined) {
						argv["name"] = await promptForRequiredField(
							"name",
							"The name for this application."
						);
					}
					if (argv["scheduling-policy"] === undefined) {
						argv["scheduling-policy"] = await promptForRequiredEnumField(
							"scheduling-policy",
							"Variant descriptions: - \`default\`: Selects a scheduler-backed application. Use \`default\` when the Containers scheduler should maintain the requested number of instances and manage deployment configuration, placement, scaling, versions, and rollouts. - \`durable_object\`: Selects a Durable Object-managed application. Each Durable Object creates and manages the lifecycle of its container instance. Configure application-wide observability settings here. Deployment configuration, scaling, placement constraints, versions, and rollouts do not apply.",
							["default", "durable_object"] as const
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf containers applications create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/containers/applications`,
						pathParams: {},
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
											command: argv["configuration-command"],
											entrypoint: argv["configuration-entrypoint"],
											environment_variables: parseObjectArray(
												argv["configuration-environment-variables"],
												"configuration-environment-variables"
											),
											image: resolveFileToken(
												argv["configuration-image"] as string | undefined,
												"configuration-image",
												"text"
											),
											instance_type: argv["configuration-instance-type"],
											observability: {
												logs: {
													enabled:
														argv["configuration-observability-logs-enabled"],
												},
											},
											disk: {
												size_mb: argv["configuration-disk-size-mb"],
											},
											memory_mib: argv["configuration-memory-mib"],
											vcpu: argv["configuration-vcpu"],
											wrangler_ssh: {
												enabled: argv["configuration-wrangler-ssh-enabled"],
												port: argv["configuration-wrangler-ssh-port"],
											},
										},
										constraints: {
											jurisdiction: resolveFileToken(
												argv["constraints-jurisdiction"] as string | undefined,
												"constraints-jurisdiction",
												"text"
											),
											regions: argv["constraints-regions"],
										},
										durable_objects: {
											namespace_id: resolveFileToken(
												argv["durable-objects-namespace-id"] as
													| string
													| undefined,
												"durable-objects-namespace-id",
												"text"
											),
											class_name: resolveFileToken(
												argv["durable-objects-class-name"] as
													| string
													| undefined,
												"durable-objects-class-name",
												"text"
											),
											script_name: resolveFileToken(
												argv["durable-objects-script-name"] as
													| string
													| undefined,
												"durable-objects-script-name",
												"text"
											),
										},
										instances: argv["instances"],
										max_instances: argv["max-instances"],
										name: resolveFileToken(
											argv["name"] as string | undefined,
											"name",
											"text"
										),
										observability: {
											logs: {
												enabled: argv["observability-logs-enabled"],
											},
										},
										rollout_active_grace_period:
											argv["rollout-active-grace-period"],
										scheduling_policy: argv["scheduling-policy"],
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
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, { body: bodyData, account_id: accountId })
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody({
					configuration: {
						authorized_keys: parseObjectArray(
							argv["configuration-authorized-keys"],
							"configuration-authorized-keys"
						),
						command: argv["configuration-command"],
						entrypoint: argv["configuration-entrypoint"],
						environment_variables: parseObjectArray(
							argv["configuration-environment-variables"],
							"configuration-environment-variables"
						),
						image: resolveFileToken(
							argv["configuration-image"] as string | undefined,
							"configuration-image",
							"text"
						),
						instance_type: argv["configuration-instance-type"],
						observability: {
							logs: {
								enabled: argv["configuration-observability-logs-enabled"],
							},
						},
						disk: {
							size_mb: argv["configuration-disk-size-mb"],
						},
						memory_mib: argv["configuration-memory-mib"],
						vcpu: argv["configuration-vcpu"],
						wrangler_ssh: {
							enabled: argv["configuration-wrangler-ssh-enabled"],
							port: argv["configuration-wrangler-ssh-port"],
						},
					},
					constraints: {
						jurisdiction: resolveFileToken(
							argv["constraints-jurisdiction"] as string | undefined,
							"constraints-jurisdiction",
							"text"
						),
						regions: argv["constraints-regions"],
					},
					durable_objects: {
						namespace_id: resolveFileToken(
							argv["durable-objects-namespace-id"] as string | undefined,
							"durable-objects-namespace-id",
							"text"
						),
						class_name: resolveFileToken(
							argv["durable-objects-class-name"] as string | undefined,
							"durable-objects-class-name",
							"text"
						),
						script_name: resolveFileToken(
							argv["durable-objects-script-name"] as string | undefined,
							"durable-objects-script-name",
							"text"
						),
					},
					instances: argv["instances"],
					max_instances: argv["max-instances"],
					name: resolveFileToken(
						argv["name"] as string | undefined,
						"name",
						"text"
					),
					observability: {
						logs: {
							enabled: argv["observability-logs-enabled"],
						},
					},
					rollout_active_grace_period: argv["rollout-active-grace-period"],
					scheduling_policy: argv["scheduling-policy"],
				});
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
