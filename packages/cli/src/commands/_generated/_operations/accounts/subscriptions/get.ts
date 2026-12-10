/** @generated from accounts.subscriptions.get */
import { path } from "#api";

export default {
	method: "GET",
	path: (request: Record<string, unknown>) =>
		path`/${request.account_or_zone}/${request.account_or_zone_id}/subscriptions`,
	query: ["page", "per_page"],
} as const;
