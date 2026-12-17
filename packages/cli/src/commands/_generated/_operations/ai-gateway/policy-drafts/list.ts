/** @generated from ai-gateway.policy-drafts.list */
import { path } from "#api";

export default {
	method: "GET",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/ai-gateway/gateways/${request.gateway_id}/policy_drafts`,
	query: ["page", "per_page"],
	errors: {
		400: "BadRequestError",
		404: "NotFoundError",
	},
} as const;
