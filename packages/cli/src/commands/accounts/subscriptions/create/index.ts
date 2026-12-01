import {
	appInstallIdDescription,
	bodyDescription,
	componentValuesDescription,
	description,
	dryRunDescription,
	frequencyChoices,
	frequencyDescription,
	ratePlanCurrencyDescription,
	ratePlanExternallyManagedDescription,
	ratePlanIdDescription,
	ratePlanIsContractDescription,
	ratePlanPublicNameDescription,
	ratePlanScopeDescription,
	ratePlanSetsDescription,
} from "./meta.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	getZoneId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { compactBody, parseBody, parseObjectArray } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { resolveFileToken } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";
import { log } from "#lib/ui/log.js";
import createSubscription from "#operations/accounts/subscriptions/create.js";
import getSubscriptions from "#operations/accounts/subscriptions/get.js";

const WORKERS_PAID_RATE_PLAN = "workers_paid";
const OBSERVABILITY_PAID_RATE_PLAN = "observability_paid";
const OBSERVABILITY_RATE_PLANS = new Set([
	"observability_paid",
	"observability_ent",
]);

interface SubscriptionSummary {
	id?: string;
	state?: string;
	rate_plan?: {
		id?: string;
	};
}

function extractRequestedRatePlanId(body: unknown): string | undefined {
	if (body === null || typeof body !== "object") {
		return undefined;
	}
	const ratePlan = (body as Record<string, unknown>).rate_plan;
	if (ratePlan === null || typeof ratePlan !== "object") {
		return undefined;
	}
	const id = (ratePlan as Record<string, unknown>).id;
	return typeof id === "string" ? id : undefined;
}

function extractRequestedFrequency(body: unknown): string | undefined {
	if (body === null || typeof body !== "object") {
		return undefined;
	}
	const frequency = (body as Record<string, unknown>).frequency;
	return typeof frequency === "string" && frequency.length > 0
		? frequency
		: undefined;
}

function isWorkersPaidAccountRequest(
	accountOrZone: "accounts" | "zones",
	body: unknown
): boolean {
	if (accountOrZone !== "accounts") {
		return false;
	}
	return (
		extractRequestedRatePlanId(body)?.toLowerCase() === WORKERS_PAID_RATE_PLAN
	);
}

function extractSubscriptionsList(subscriptions: unknown): unknown[] {
	if (Array.isArray(subscriptions)) {
		return subscriptions;
	}
	if (
		subscriptions !== null &&
		typeof subscriptions === "object" &&
		"result" in subscriptions &&
		Array.isArray((subscriptions as { result: unknown }).result)
	) {
		return (subscriptions as { result: unknown[] }).result;
	}
	return [];
}

function hasActiveObservabilitySubscription(subscriptions: unknown): boolean {
	return extractSubscriptionsList(subscriptions).some((item) => {
		if (item === null || typeof item !== "object") {
			return false;
		}
		const sub = item as SubscriptionSummary;
		if (sub.state?.toLowerCase() === "expired") {
			return false;
		}
		const ratePlanId = sub.rate_plan?.id?.toLowerCase();
		return ratePlanId !== undefined && OBSERVABILITY_RATE_PLANS.has(ratePlanId);
	});
}

function buildCompanionObservabilityBody(
	body: unknown
): Record<string, unknown> {
	const frequency = extractRequestedFrequency(body);
	return {
		rate_plan: { id: OBSERVABILITY_PAID_RATE_PLAN },
		...(frequency ? { frequency } : {}),
	};
}

function assembleBodyFromFlags(argv: Args): Record<string, unknown> {
	return compactBody({
		app: {
			install_id: resolveFileToken(
				argv["app-install-id"] as string | undefined,
				"app-install-id",
				"text"
			),
		},
		component_values: parseObjectArray(
			argv["component-values"],
			"component-values"
		),
		frequency: argv.frequency,
		rate_plan: {
			currency: resolveFileToken(
				argv["rate-plan-currency"] as string | undefined,
				"rate-plan-currency",
				"text"
			),
			externally_managed: argv["rate-plan-externally-managed"],
			id: resolveFileToken(
				argv["rate-plan-id"] as string | undefined,
				"rate-plan-id",
				"text"
			),
			is_contract: argv["rate-plan-is-contract"],
			public_name: resolveFileToken(
				argv["rate-plan-public-name"] as string | undefined,
				"rate-plan-public-name",
				"text"
			),
			scope: resolveFileToken(
				argv["rate-plan-scope"] as string | undefined,
				"rate-plan-scope",
				"text"
			),
			sets: argv["rate-plan-sets"],
		},
	});
}

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(`$0 accounts subscriptions create\n\n${description}`)
		.option("app-install-id", {
			type: "string",
			description: appInstallIdDescription,
		})
		.option("component-values", {
			type: "string",
			description: componentValuesDescription,
		})
		.option("frequency", {
			type: "string",
			description: frequencyDescription,
			choices: frequencyChoices,
		})
		.coerce("frequency", (value) =>
			resolveFileToken(value, "frequency", "text")
		)
		.option("rate-plan-currency", {
			type: "string",
			description: ratePlanCurrencyDescription,
		})
		.option("rate-plan-externally-managed", {
			type: "boolean",
			description: ratePlanExternallyManagedDescription,
		})
		.option("rate-plan-id", {
			type: "string",
			description: ratePlanIdDescription,
		})
		.option("rate-plan-is-contract", {
			type: "boolean",
			description: ratePlanIsContractDescription,
		})
		.option("rate-plan-public-name", {
			type: "string",
			description: ratePlanPublicNameDescription,
		})
		.option("rate-plan-scope", {
			type: "string",
			description: ratePlanScopeDescription,
		})
		.option("rate-plan-sets", {
			type: "string",
			array: true,
			description: ratePlanSetsDescription,
		})
		.option("dry-run", {
			type: "boolean",
			description: dryRunDescription,
			default: false,
		})
		.option("body", {
			type: "string",
			description: bodyDescription,
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create",
	describe: "Create Subscription",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "accounts subscriptions create",
				classification: {
					safeFlags: [
						"frequency",
						"rate-plan-externally-managed",
						"rate-plan-is-contract",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const bodyData =
					argv.body !== undefined
						? parseBody(argv.body)
						: assembleBodyFromFlags(argv);
				const accountOrZone = argv.zone === undefined ? "accounts" : "zones";

				if (argv.dryRun) {
					const dryRunAccountId =
						accountOrZone === "accounts"
							? await resolveAccountIdSilent()
							: undefined;
					const accountOrZoneId =
						argv.zone ?? dryRunAccountId ?? "<account-id>";
					const url = `https://api.cloudflare.com/client/v4/${accountOrZone}/${accountOrZoneId}/subscriptions`;
					const pathParams = {
						"account-or-zone": String(accountOrZone),
						"account-or-zone-id": String(accountOrZoneId),
					};
					if (isWorkersPaidAccountRequest(accountOrZone, bodyData)) {
						formatOutput({
							command: "cf accounts subscriptions create",
							method: "POST",
							url,
							pathParams,
							bodyKind: "json",
							body: bodyData,
							companionSubscriptions: [
								{
									method: "POST",
									url,
									body: buildCompanionObservabilityBody(bodyData),
								},
							],
						});
						return;
					}
					formatDryRun({
						command: "cf accounts subscriptions create",
						method: "POST",
						url,
						pathParams,
						bodyKind: "json",
						body: bodyData,
					});
					return;
				}

				const client = await createCommandClient(argv);
				const accountOrZoneId =
					accountOrZone === "zones"
						? await getZoneId({ zone: argv.zone }, client, {
								quiet: argv.quiet,
							})
						: argv.local
							? LOCAL_ACCOUNT_ID
							: await getAccountId();
				if (accountOrZone === "zones") {
					argv.zoneId = accountOrZoneId;
				} else {
					argv.accountId = accountOrZoneId;
				}

				const result = await withProgress("Creating", async () =>
					client.send(createSubscription, {
						body: bodyData,
						account_or_zone: accountOrZone,
						account_or_zone_id: accountOrZoneId,
					})
				);

				if (
					!argv.local &&
					isWorkersPaidAccountRequest(accountOrZone, bodyData)
				) {
					try {
						const existing = await withProgress(
							"Checking Observability subscription",
							async () =>
								client.send(getSubscriptions, {
									account_or_zone: "accounts",
									account_or_zone_id: accountOrZoneId,
								})
						);
						if (!hasActiveObservabilitySubscription(existing)) {
							const companionBody = buildCompanionObservabilityBody(bodyData);
							await withProgress("Activating Observability Paid", async () =>
								client.send(createSubscription, {
									body: companionBody,
									account_or_zone: "accounts",
									account_or_zone_id: accountOrZoneId,
								})
							);
							if (!argv.quiet) {
								log.info(
									"Also activated Observability Paid (`observability_paid`)."
								);
							}
						}
					} catch (error) {
						const message =
							error instanceof Error ? error.message : String(error);
						if (!argv.quiet) {
							log.warn(
								`Workers Paid was created, but activating Observability Paid failed: ${message}`
							);
						}
					}
				}

				formatOutput(result, { successLabel: "Created" });
			}
		),
};

export default command;
