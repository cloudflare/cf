/** @generated from wallets.activation.create */
import { path } from "#api";

export default {
	method: "POST",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/wallets/activation`,
	body: "json",
	constants: {
		accepted_terms_of_service: true,
	},
	errors: {
		403: "ForbiddenError",
		503: "ServiceUnavailableError",
	},
} as const;
