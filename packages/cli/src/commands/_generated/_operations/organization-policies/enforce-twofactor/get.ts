/** @generated from organization-policies.enforce-twofactor.get */
import { path } from "#api";

export default {
	method: "GET",
	path: (request: Record<string, unknown>) =>
		path`/organizations/${request.organization_id}/policies/enforce-twofactor`,
	errors: {
		400: "BadRequestError",
		401: "UnauthorizedError",
		403: "ForbiddenError",
		500: "InternalServerError",
		503: "ServiceUnavailableError",
		504: "GatewayTimeoutError",
	},
} as const;
