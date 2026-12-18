import operation from "../../../_operations/zero-trust/access/saml-encryption-certificates/rotate.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * rotate command
 * @generated from apis/overlays/zero-trust.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 zero-trust access saml-encryption-certificates rotate <saml-cert-set-id>\n\nRotates the SAML encryption certificates within the specified certificate set. This generates a new certificate and moves the current certificate to the previous slot. If a previous certificate exists, it will be deactivated and removed. This endpoint ensures zero-downtime rotation by maintaining both current and previous certificates during the transition period, allowing IdPs time to update their configurations. Automated rotation happens 30 days before a current certificate's expiration."
		)
		.positional("saml-cert-set-id", {
			type: "string",
			description: "UID of the SAML certificate set to rotate.",
			demandOption: true,
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "rotate <saml-cert-set-id>",
	describe: "Rotate SAML certificate",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zero-trust access saml-encryption-certificates rotate",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (argv.dryRun) {
					await client.preview(
						operation,
						{
							account_id: accountId,
							saml_cert_set_id: argv["saml-cert-set-id"],
						},
						{
							command:
								"cf zero-trust access saml-encryption-certificates rotate",
							path: "/accounts/{account_id}/access/saml_certificates/{saml_cert_set_id}/rotate",
							pathParams: { saml_cert_set_id: "saml-cert-set-id" },
						}
					);
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						account_id: accountId,
						saml_cert_set_id: argv["saml-cert-set-id"],
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
