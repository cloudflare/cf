/** @generated from ai-gateway.policy-drafts.delete */
import { path } from "#api";

export default {
	method: "DELETE",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/ai-gateway/gateways/${request.gateway_id}/policy_drafts/${request.id}`,
	errors: {
		404: "NotFoundError",
	},
} as const;
