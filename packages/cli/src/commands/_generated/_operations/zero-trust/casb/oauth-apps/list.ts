/** @generated from zero-trust.casb.oauth-apps.list */
import { path } from "#api";

export default {
	method: "GET",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/one/oauth-apps`,
	query: ["integration", "page", "page_size", "search"],
	errors: {
		400: "BadRequestError",
		404: "NotFoundError",
	},
} as const;
