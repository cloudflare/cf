import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/accounts.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	prepareApiRequest,
	requestApi,
} from "#lib/auth.js";
import { compactBody, parseBody, setNestedValue } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 accounts create\n\nCreate an Account. To create the Account within an Organization, provide `unit.id` and omit `standalone`. To create a standalone Free Account, provide `standalone: true` and omit `unit`. Providing both fields is invalid. If you omit both fields, Cloudflare can determine the destination only when the User is an administrator of exactly one Organization. Cloudflare creates the Account in that Organization; otherwise, the request returns an error. Account names are limited to 65 UTF-8 bytes."
		),
		{
			"idempotency-key": {
				type: "string",
				description:
					"Optional key that identifies an Account-creation request. Free Account creation can require exactly one valid key, so API clients should send a key with every Account-creation request. Reuse the same key when retrying the same request.",
			},
			name: {
				type: "string",
				description: "Account name, limited to 65 UTF-8 bytes.",
			},
			standalone: {
				type: "boolean",
				description:
					"Set to `true` and omit `unit` to create a standalone Free Account. If provided, this field must be `true`.",
			},
			type: {
				type: "string",
				description:
					"The type of Account to create. Use `enterprise` only with a `unit` in an Organization that is entitled to create Enterprise Accounts; otherwise the request is rejected. Standalone Accounts must be `standard`. The type cannot be changed after the Account is created.",
				choices: ["standard", "enterprise"],
				defaultDescription: '"standard"',
			},
			"unit-id": { type: "string", description: "Tenant unit ID" },
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description:
					"Raw JSON request body (bypasses individual flags). Parameters for account creation",
			},
		}
	);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create",
	describe: "Create an Account",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "accounts create",
				classification: {
					safeFlags: ["standalone", "type", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const headers: Record<string, string> = {};
				if (argv["idempotency-key"] !== undefined)
					headers["Idempotency-Key"] = String(argv["idempotency-key"]);
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["name"] === undefined) {
						argv["name"] = await promptForRequiredField(
							"name",
							"Account name, limited to 65 UTF-8 bytes."
						);
					}
				};
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf accounts create",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: {},
							request: prepareApiRequest(client, "POST", `/accounts`, {
								body: bodyData,
								headers: Object.keys(headers).length > 0 ? headers : undefined,
							}),
						});
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						requestApi<unknown>(client, "POST", `/accounts`, {
							body: bodyData,
							headers: Object.keys(headers).length > 0 ? headers : undefined,
						})
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData: Record<string, unknown> = {};
				if (argv["name"] !== undefined)
					setNestedValue(bodyData, ["name"], argv["name"]);
				if (argv["standalone"] !== undefined)
					setNestedValue(bodyData, ["standalone"], argv["standalone"]);
				if (argv["type"] !== undefined)
					setNestedValue(bodyData, ["type"], argv["type"]);
				if (argv["unit-id"] !== undefined)
					setNestedValue(bodyData, ["unit", "id"], argv["unit-id"]);
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf accounts create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: {},
						request: prepareApiRequest(client, "POST", `/accounts`, {
							body: bodyData,
							headers: Object.keys(headers).length > 0 ? headers : undefined,
						}),
					});
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					requestApi<unknown>(client, "POST", `/accounts`, {
						body: bodyData,
						headers: Object.keys(headers).length > 0 ? headers : undefined,
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
