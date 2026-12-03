/** @generated from containers.snapshots.list */
import { path } from "#api";

export default {
	method: "GET",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/containers/snapshots`,
	query: ["application_id", "per_page", "page_token", "jurisdiction"],
	errors: {
		400: "BadRequestError",
		401: "UnauthorizedError",
		403: "ForbiddenError",
		500: "InternalServerError",
		503: "ServiceUnavailableError",
	},
} as const;
