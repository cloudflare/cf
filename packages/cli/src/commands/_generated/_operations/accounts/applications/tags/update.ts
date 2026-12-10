/** @generated from accounts.applications.tags.update */
import { path } from "#api";

export default {
	method: "PUT",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/resource-library/applications/${request.id}/tags`,
	body: "json",
	errors: {
		403: "ForbiddenError",
		404: "NotFoundError",
		422: "UnprocessableEntityError",
		502: "BadGatewayError",
	},
} as const;
