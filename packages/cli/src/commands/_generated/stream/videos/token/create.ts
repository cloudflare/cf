import operation from "../../../_operations/stream/videos/token/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/stream.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { compactBody, parseBody, parseObjectArray } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { confirmDelete } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 stream videos token create <identifier>\n\nCreates a signed URL token for a video. If a body is not provided in the request, a token is created with default values."
			)
			.positional("identifier", {
				type: "string",
				description:
					"A Cloudflare-generated unique identifier for a media item.",
				demandOption: true,
			}),
		{
			"access-rules": {
				type: "string",
				description:
					'The optional list of access rule constraints on the token. Access can be blocked or allowed based on an IP, IP range, or by country. Access rules are evaluated from first to last. If a rule matches, the associated action is applied and no further rules are evaluated. Provide as a JSON array of objects. Shape: [{"action"?: "allow" | "block", "country"?: [string], "ip"?: [string], "type"?: "any" | "ip.src" | "ip.geoip.country"}]. ? marks optional keys.',
			},
			downloadable: {
				type: "boolean",
				description:
					"The optional boolean value that enables using signed tokens to access MP4 download links for a video.",
				defaultDescription: "false",
			},
			exp: {
				type: "number",
				description:
					"The optional unix epoch timestamp that specficies the time after a token is not accepted. The maximum time specification is 24 hours from issuing time. If this field is not set, the default is one hour after issuing.",
			},
			"flags-original": {
				type: "boolean",
				description:
					"Whether to return the original video without transformations.",
				defaultDescription: "false",
			},
			id: {
				type: "string",
				description:
					"The optional ID of a Stream signing key. If present, the `pem` field is also required.",
			},
			nbf: {
				type: "number",
				description:
					"The optional unix epoch timestamp that specifies the time before a the token is not accepted. If this field is not set, the default is one hour before issuing.",
			},
			pem: {
				type: "string",
				description:
					"The optional base64 encoded private key in PEM format associated with a Stream signing key. If present, the `id` field is also required.",
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			force: {
				type: "boolean",
				alias: "f",
				description: "Skip confirmation (useful in scripts and CI)",
				default: false,
			},
			body: {
				type: "string",
				description: "Raw JSON request body (bypasses individual flags)",
			},
		}
	)
		.coerce("exp", finiteNumber("--exp"))
		.coerce("nbf", finiteNumber("--nbf"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create <identifier>",
	describe: "Create signed URL tokens for videos",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "stream videos token create",
				classification: {
					safeFlags: ["downloadable", "flags-original", "dry-run", "force"],
					shortFlagAliases: { f: { canonical: "force", type: "boolean" } },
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
							command: "cf stream videos token create",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: { identifier: String(argv["identifier"] ?? "") },
							request: client.prepare(operation, {
								body: bodyData,
								account_id: accountId,
								identifier: argv["identifier"],
							}),
							sensitiveBodyPaths: [["pem"]],
						});
						return;
					}

					if (
						!(await confirmDelete({
							force: Boolean(argv.force),
							message: `Provision temporary token? For use at scale, consider creating a signing key instead.`,
						}))
					) {
						return;
					}
					const result = await withProgress(`Processing`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							identifier: argv["identifier"],
						})
					);
					formatOutput(result, { successLabel: `Done` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					accessRules: parseObjectArray(argv["access-rules"], "access-rules"),
					downloadable: argv["downloadable"],
					exp: argv["exp"],
					flags: {
						original: argv["flags-original"],
					},
					id: argv["id"],
					nbf: argv["nbf"],
					pem: argv["pem"],
				});
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf stream videos token create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: { identifier: String(argv["identifier"] ?? "") },
						request: client.prepare(operation, {
							body: bodyData,
							account_id: accountId,
							identifier: argv["identifier"],
						}),
						sensitiveBodyPaths: [["pem"]],
					});
					return;
				}

				if (
					!(await confirmDelete({
						force: Boolean(argv.force),
						message: `Provision temporary token? For use at scale, consider creating a signing key instead.`,
					}))
				) {
					return;
				}
				const result = await withProgress(`Processing`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						identifier: argv["identifier"],
					})
				);
				formatOutput(result, { successLabel: `Done` });
			}
		),
};

export default command;
