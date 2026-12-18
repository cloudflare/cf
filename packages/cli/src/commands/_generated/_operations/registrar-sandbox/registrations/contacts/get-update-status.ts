/** @generated from registrar-sandbox.registrations.contacts.get-update-status */
import { path } from "#api";

export default {
	method: "GET",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/registrar-sandbox/registrations/${request.domain_name}/contacts/update-status`,
	errors: {
		404: "NotFoundError",
	},
} as const;
