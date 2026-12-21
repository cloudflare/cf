import operation from "../../_operations/containers/registries/create.js";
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
import { compactBody, parseBody } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import {
	promptForRequiredEnumField,
	promptForRequiredField,
} from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 containers registries create\n\nRegisters credentials for a supported private external image registry so Containers can pull images from it. This endpoint does not create a registry or upload an image. Public Docker Hub images and images in the Cloudflare managed registry do not require this configuration. Refer to [Image management](https://developers.cloudflare.com/containers/platform-details/image-management/) for supported registries and instructions for storing registry credentials."
		),
		{
			"auth-private-credential-secret-name": {
				type: "string",
				description: "Name of the secret within the store.",
			},
			"auth-private-credential-store-id": {
				type: "string",
				description: "Identifier of the Secrets Store containing the secret.",
			},
			"auth-public-credential": {
				type: "string",
				description:
					"The non-secret part of the registry credential: an AWS access key ID for ECR,\na username for Docker Hub, or a service account email for Google Artifact Registry.\n",
			},
			domain: {
				type: "string",
				description:
					"Hostname of the private registry, without a scheme or image path. Supported\nhostnames are `docker.io`, AWS ECR hostnames, and Google Artifact Registry\n`*-docker.pkg.dev` hostnames.\n",
			},
			"is-public": {
				type: "boolean",
				description:
					"Omit this field or set it to `false`. Public Docker Hub images do not require\nregistry configuration and cannot be added with this endpoint.\n",
			},
			kind: {
				type: "string",
				description:
					"Registry provider. This must match `domain`: `DockerHub` for `docker.io`,\n`ECR` for AWS ECR, or `GAR` for Google Artifact Registry.\n",
				choices: ["ECR", "DockerHub", "GAR"],
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description:
					"Raw JSON request body (bypasses individual flags). Configuration for connecting Containers to a supported private external image registry. See [Image management](https://developers.cloudflare.com/containers/platform-details/image-management/) for supported providers and credential setup instructions. ",
			},
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create",
	describe: "Configure a private external image registry",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "containers registries create",
				classification: {
					safeFlags: ["is-public", "kind", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["auth-private-credential-secret-name"] === undefined) {
						argv["auth-private-credential-secret-name"] =
							await promptForRequiredField(
								"auth-private-credential-secret-name",
								"Name of the secret within the store."
							);
					}
					if (argv["auth-private-credential-store-id"] === undefined) {
						argv["auth-private-credential-store-id"] =
							await promptForRequiredField(
								"auth-private-credential-store-id",
								"Identifier of the Secrets Store containing the secret."
							);
					}
					if (argv["auth-public-credential"] === undefined) {
						argv["auth-public-credential"] = await promptForRequiredField(
							"auth-public-credential",
							"The non-secret part of the registry credential: an AWS access key ID for ECR, a username for Docker Hub, or a service account email for Google Artifact Registry. "
						);
					}
					if (argv["domain"] === undefined) {
						argv["domain"] = await promptForRequiredField(
							"domain",
							"Hostname of the private registry, without a scheme or image path. Supported hostnames are \`docker.io\`, AWS ECR hostnames, and Google Artifact Registry \`*-docker.pkg.dev\` hostnames. "
						);
					}
					if (argv["kind"] === undefined) {
						argv["kind"] = await promptForRequiredEnumField(
							"kind",
							"Registry provider. This must match \`domain\`: \`DockerHub\` for \`docker.io\`, \`ECR\` for AWS ECR, or \`GAR\` for Google Artifact Registry. ",
							["ECR", "DockerHub", "GAR"] as const
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf containers registries create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/containers/registries`,
						pathParams: {},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										auth: {
											private_credential: {
												secret_name:
													argv["auth-private-credential-secret-name"],
												store_id: argv["auth-private-credential-store-id"],
											},
											public_credential: argv["auth-public-credential"],
										},
										domain: argv["domain"],
										is_public: argv["is-public"],
										kind: argv["kind"],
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
					auth: {
						private_credential: {
							secret_name: argv["auth-private-credential-secret-name"],
							store_id: argv["auth-private-credential-store-id"],
						},
						public_credential: argv["auth-public-credential"],
					},
					domain: argv["domain"],
					is_public: argv["is-public"],
					kind: argv["kind"],
				});
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
