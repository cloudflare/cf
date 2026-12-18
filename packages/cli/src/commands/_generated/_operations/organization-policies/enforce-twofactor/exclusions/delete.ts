/** @generated from organization-policies.enforce-twofactor.exclusions.delete */
import { path } from "#api";

export default {
	method: "DELETE",
	path: (request: Record<string, unknown>) =>
		path`/organizations/${request.organization_id}/policies/enforce-twofactor/exclusions/${request.excluded_account_id}`,
	headers: ["If-Policy-Revision"],
	errors: {
		400: "BadRequestError",
		401: "UnauthorizedError",
		403: "ForbiddenError",
		404: "NotFoundError",
		412: "PreconditionFailedError",
		500: "InternalServerError",
		503: "ServiceUnavailableError",
		504: "GatewayTimeoutError",
	},
} as const;
