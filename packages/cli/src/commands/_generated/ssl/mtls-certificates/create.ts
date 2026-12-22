import operation from "../../_operations/ssl/mtls-certificates/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/ssl.ts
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
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 ssl mtls-certificates create\n\nUpload a certificate that you want to use with mTLS-enabled Cloudflare services, such as Bring Your Own CA (BYO-CA) for mTLS. To create certificates issued by the Cloudflare managed CA, use the [Create Client Certificate endpoint](/api/resources/client_certificates/methods/create/)."
		),
		{
			ca: {
				type: "boolean",
				description:
					"Indicates whether the certificate is a CA or leaf certificate.",
			},
			certificates: {
				type: "string",
				description:
					"The uploaded root CA certificate. Responses return the certificates as Cloudflare stores them, re-encoded as PEM, not byte for byte as uploaded. Each certificate block ends with a newline, base64 lines are wrapped at 64 characters, text between blocks is dropped, and a chain may be reordered. Compare certificates by their decoded content rather than as strings.",
			},
			"geo-key-policy-region": {
				type: "string",
				description:
					"Region to restrict the private key to. Use a `region_key` returned by the [List Zero Trust regions endpoint](/api/resources/zero_trust/subresources/regions/methods/list/).",
			},
			"geo-key-policy-use-case": {
				type: "string",
				description:
					"Use-case identifier for the key-wrapping policy. Use `gateway` for a Gateway inspection CA.",
			},
			name: {
				type: "string",
				description:
					"Optional unique name for the certificate. Only used for human readability.",
			},
			"private-key": {
				type: "string",
				description:
					"The private key for the certificate. Required for leaf certificates (`ca: false`) and whenever `geo_key_policy` is provided. Also needed for specific use cases such as using a custom certificate with Zero Trust's block page.",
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
		}
	).check((argv) => {
		const groupSet = ["geo-key-policy-region", "geo-key-policy-use-case"].some(
			(k) => argv[k] !== undefined
		);
		if (!argv.body && groupSet) {
			const missing = [
				"geo-key-policy-region",
				"geo-key-policy-use-case",
			].filter((k) => argv[k] === undefined);
			if (missing.length > 0) {
				throw new Error(
					`${missing.map((m) => "--" + m).join(", ")} ${missing.length === 1 ? "is" : "are"} required when any --geo-key-policy-* flag is set`
				);
			}
		}
		return true;
	});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create",
	describe: "Upload mTLS certificate",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "ssl mtls-certificates create",
				classification: {
					safeFlags: ["ca", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["ca"] === undefined) {
						throw new Error(
							"--ca is required (or pass --body with this field set)."
						);
					}
					if (argv["certificates"] === undefined) {
						argv["certificates"] = await promptForRequiredField(
							"certificates",
							"The uploaded root CA certificate. Responses return the certificates as Cloudflare stores them, re-encoded as PEM, not byte for byte as uploaded. Each certificate block ends with a newline, base64 lines are wrapped at 64 characters, text between blocks is dropped, and a chain may be reordered. Compare certificates by their decoded content rather than as strings."
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf ssl mtls-certificates create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/mtls_certificates`,
						pathParams: {},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										ca: argv["ca"],
										certificates: argv["certificates"],
										geo_key_policy: {
											region: argv["geo-key-policy-region"],
											use_case: argv["geo-key-policy-use-case"],
										},
										name: argv["name"],
										private_key: argv["private-key"],
									}),
						sensitiveBodyPaths: [["private_key"]],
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
					ca: argv["ca"],
					certificates: argv["certificates"],
					geo_key_policy: {
						region: argv["geo-key-policy-region"],
						use_case: argv["geo-key-policy-use-case"],
					},
					name: argv["name"],
					private_key: argv["private-key"],
				});
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
