/** @generated from zero-trust.access.logs.idp-diagnostics.list */
import { path } from "#api";

export default {
	method: "GET",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/access/logs/idp_diagnostics`,
	query: [
		"idp_id",
		"ray_id",
		"user_email",
		"env",
		"outcome",
		"since",
		"page",
		"per_page",
	],
} as const;
