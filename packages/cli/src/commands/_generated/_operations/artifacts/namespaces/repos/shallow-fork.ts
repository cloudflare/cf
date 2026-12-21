/** @generated from artifacts.namespaces.repos.shallow-fork */
import { path } from "#api";

export default {
	method: "POST",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/artifacts/namespaces/${request.namespace}/repos/${request.name}/shallow-fork`,
	body: "json",
	errors: {
		400: "BadRequestError",
		401: "UnauthorizedError",
		403: "ForbiddenError",
		404: "NotFoundError",
		409: "ConflictError",
		413: "ContentTooLargeError",
		422: "UnprocessableEntityError",
		500: "InternalServerError",
		503: "ServiceUnavailableError",
	},
} as const;
