/** @generated from registrar-sandbox.registrations.contacts.update */
import { path } from "#api";

export default {
	method: "PATCH",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/registrar-sandbox/registrations/${request.domain_name}/contacts`,
	headers: ["Prefer"],
	body: "json",
	errors: {
		400: "BadRequestError",
		404: "NotFoundError",
		409: "ConflictError",
		422: "UnprocessableEntityError",
	},
} as const;
