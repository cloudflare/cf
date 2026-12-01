import type { LeafOverrideMeta } from "#lib/command-meta.js";

export const description =
	"Creates an account or zone subscription. When creating `workers_paid` on an account without an active Observability subscription, also activates `observability_paid`.\n\nRuns against your account. Pass --zone to run against a zone instead. CLOUDFLARE_ZONE_ID is ignored.";

export const appInstallIdDescription = "app install id.";
export const componentValuesDescription =
	'Configurable component values for the subscription. Provide as a JSON array of objects or @path/to/file.json. Shape: [{"default"?: number, "display_name"?: string, "kind"?: "enum" | "sum" | "usage", "name"?: string, "price"?: number, ...more}]. ? marks optional keys.';
export const frequencyChoices = [
	"weekly",
	"monthly",
	"quarterly",
	"yearly",
] as const;
export const frequencyDescription =
	"How often the subscription is renewed automatically.";
export const ratePlanCurrencyDescription =
	"The currency applied to the rate plan subscription.";
export const ratePlanExternallyManagedDescription =
	"Whether this rate plan is managed externally from Cloudflare.";
export const ratePlanIdDescription = "The ID of the rate plan.";
export const ratePlanIsContractDescription =
	"Whether a rate plan is enterprise-based (or newly adopted term contract).";
export const ratePlanPublicNameDescription = "The full name of the rate plan.";
export const ratePlanScopeDescription =
	"The scope that this rate plan applies to.";
export const ratePlanSetsDescription =
	"The list of sets this rate plan applies to. Returns array of strings.";
export const dryRunDescription =
	"Validate and show what would happen without executing";
export const bodyDescription =
	"Raw JSON request body (bypasses individual flags)";

export default {
	description,
	usage: "cf accounts subscriptions create [options]",
	arguments: [],
	options: [
		{
			name: "app-install-id",
			type: "string",
			required: false,
			description: appInstallIdDescription,
		},
		{
			name: "component-values",
			type: "string",
			required: false,
			description: componentValuesDescription,
		},
		{
			name: "frequency",
			type: "string",
			required: false,
			description: frequencyDescription,
			enum: [...frequencyChoices],
		},
		{
			name: "rate-plan-currency",
			type: "string",
			required: false,
			description: ratePlanCurrencyDescription,
		},
		{
			name: "rate-plan-externally-managed",
			type: "boolean",
			required: false,
			description: ratePlanExternallyManagedDescription,
		},
		{
			name: "rate-plan-id",
			type: "string",
			required: false,
			description: ratePlanIdDescription,
		},
		{
			name: "rate-plan-is-contract",
			type: "boolean",
			required: false,
			description: ratePlanIsContractDescription,
		},
		{
			name: "rate-plan-public-name",
			type: "string",
			required: false,
			description: ratePlanPublicNameDescription,
		},
		{
			name: "rate-plan-scope",
			type: "string",
			required: false,
			description: ratePlanScopeDescription,
		},
		{
			name: "rate-plan-sets",
			type: "string",
			array: true,
			required: false,
			description: ratePlanSetsDescription,
		},
		{
			name: "dry-run",
			type: "boolean",
			required: false,
			description: dryRunDescription,
			default: false,
		},
		{
			name: "body",
			type: "string",
			required: false,
			description: bodyDescription,
		},
	],
} satisfies LeafOverrideMeta;
