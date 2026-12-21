/** @generated from zero-trust.casb.integrations.oauth-apps.users.list */
import { path } from "#api";

export default {
	method: "GET",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/one/integrations/${request.id}/oauth-apps/${request.app_id}/users`,
	query: ["page", "page_size", "permission", "resource", "search"],
	errors: {
		400: "BadRequestError",
		404: "NotFoundError",
	},
} as const;
