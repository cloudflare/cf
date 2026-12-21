/** @generated from zero-trust.casb.asset-schemas.action-types.list */
import { path } from "#api";

export default {
	method: "GET",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/data-security/posture/asset_schemas/${request.asset_class}/action_types`,
	query: ["cursor", "per_page"],
	errors: {
		400: "BadRequestError",
		401: "UnauthorizedError",
		403: "ForbiddenError",
		429: "TooManyRequestsError",
	},
} as const;
