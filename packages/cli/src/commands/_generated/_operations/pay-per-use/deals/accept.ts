/** @generated from pay-per-use.deals.accept */
import { path } from "#api";

export default {
	method: "POST",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/pay-per-use/deals/${request.deal_id}`,
	body: "json",
	constants: {
		action: "accept",
	},
	errors: {
		400: "BadRequestError",
		403: "ForbiddenError",
		404: "NotFoundError",
		409: "ConflictError",
	},
} as const;
