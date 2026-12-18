/** @generated from registrar-sandbox.registrations.contacts.cancel-update */
import { path } from "#api";

export default {
	method: "POST",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/registrar-sandbox/registrations/${request.domain_name}/contacts/update-cancel`,
	errors: {
		404: "NotFoundError",
		409: "ConflictError",
		422: "UnprocessableEntityError",
	},
} as const;
