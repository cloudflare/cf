/** @generated from zero-trust.casb.integrations.oauth-apps.global-grants.list */
import { path } from "#api";

export default {
	method: "GET",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/one/integrations/${request.id}/oauth-apps/${request.app_id}/global-grants`,
	errors: {
		404: "NotFoundError",
	},
} as const;
