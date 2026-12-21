/** @generated from registrar-sandbox.registrations.contacts.get */
import { path } from "#api";

export default {
	method: "GET",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/registrar-sandbox/registrations/${request.domain_name}/contacts`,
	errors: {
		404: "NotFoundError",
		422: "UnprocessableEntityError",
	},
} as const;
