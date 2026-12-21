/** @generated from organization-policies.enforce-twofactor.replace */
import { path } from "#api";

export default {
	method: "PUT",
	path: (request: Record<string, unknown>) =>
		path`/organizations/${request.organization_id}/policies/enforce-twofactor`,
	headers: ["If-Policy-Revision"],
	body: "json",
	errors: {
		400: "BadRequestError",
		401: "UnauthorizedError",
		403: "ForbiddenError",
		409: "ConflictError",
		412: "PreconditionFailedError",
		413: "ContentTooLargeError",
		500: "InternalServerError",
		503: "ServiceUnavailableError",
		504: "GatewayTimeoutError",
	},
} as const;
