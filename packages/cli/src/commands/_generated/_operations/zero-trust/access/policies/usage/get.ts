/** @generated from zero-trust.access.policies.usage.get */
import { path } from "#api";

export default {
	method: "GET",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/access/policies/${request.policy_id}/usage`,
	query: ["page", "per_page"],
} as const;
