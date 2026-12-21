import operation from "../../../_operations/browser-run/devtools/browser/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/browser-run.ts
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
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 browser-run devtools browser create\n\nAcquires a browser and returns its session ID and websocket URL. Optionally accepts a JSON body with session guardrails to restrict outbound HTTP/S traffic."
		),
		{
			"keep-alive": {
				type: "number",
				description: "Keep-alive time in milliseconds.",
				defaultDescription: "60000",
			},
			lab: {
				type: "boolean",
				description: "Use experimental browser.",
				defaultDescription: "false",
			},
			targets: {
				type: "boolean",
				description: "Include browser targets in response.",
				defaultDescription: "false",
			},
			"live-view-url-expires-in-ms": {
				type: "number",
				description:
					"How long the live view URL remains valid, in milliseconds (max 60 minutes). Only used when targets is true.",
				defaultDescription: "300000",
			},
			recording: {
				type: "boolean",
				description: "Recording",
				defaultDescription: "false",
			},
			"guardrails-allowed-domain-sets": {
				type: "string",
				array: true,
				description:
					"Max 4 entries: curated preset names (common-cdns) and/or https URLs of newline-separated hostname lists.",
			},
			"guardrails-allowed-domains": {
				type: "string",
				array: true,
				description:
					"Hostname patterns, max 50. Supports exact hosts (example.com) or a single * wildcard anywhere. Prefer *.example.com (subdomain wildcard) over *example.com (prefix wildcard) to avoid matching overbroad lookalikes like evilexample.com.",
			},
			"guardrails-denied-domain-sets": {
				type: "string",
				array: true,
				description:
					"Max 4 entries, same format as allowedDomainSets. Every hostname they list is blocked, as if it were in deniedDomains.",
			},
			"guardrails-denied-domains": {
				type: "string",
				array: true,
				description:
					"Hostname patterns to block, max 50, same syntax as allowedDomains. Takes precedence over allowedDomains and allowedDomainSets. On its own, every other hostname stays allowed, and WebRTC UDP traffic is not blocked: only allowedDomains turns off non-proxied UDP. An entry may not also appear in allowedDomains.",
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
	)
		.coerce("keep-alive", finiteNumber("--keep-alive"))
		.coerce(
			"live-view-url-expires-in-ms",
			finiteNumber("--live-view-url-expires-in-ms")
		);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create",
	describe: "Get a browser session ID.",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "browser-run devtools browser create",
				classification: {
					safeFlags: ["lab", "targets", "recording", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					keep_alive: argv["keep-alive"],
					lab: argv["lab"],
					targets: argv["targets"],
					liveViewUrlExpiresInMs: argv["live-view-url-expires-in-ms"],
					recording: argv["recording"],
				};
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf browser-run devtools browser create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/browser-run/devtools/browser`,
						pathParams: {},
						query: queryParams,
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody({
										guardrails: {
											allowedDomainSets: argv["guardrails-allowed-domain-sets"],
											allowedDomains: argv["guardrails-allowed-domains"],
											deniedDomainSets: argv["guardrails-denied-domain-sets"],
											deniedDomains: argv["guardrails-denied-domains"],
										},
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
					const qs = new URLSearchParams(
						Object.entries(queryParams)
							.filter(([, v]) => v !== undefined)
							.map(([k, v]) => [k, String(v)])
					).toString();
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							...queryParams,
						})
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody({
					guardrails: {
						allowedDomainSets: argv["guardrails-allowed-domain-sets"],
						allowedDomains: argv["guardrails-allowed-domains"],
						deniedDomainSets: argv["guardrails-denied-domain-sets"],
						deniedDomains: argv["guardrails-denied-domains"],
					},
				});
				const qs = new URLSearchParams(
					Object.entries(queryParams)
						.filter(([, v]) => v !== undefined)
						.map(([k, v]) => [k, String(v)])
				).toString();
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
