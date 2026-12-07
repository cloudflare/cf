/** @generated from pay-per-use.publisher.usage-stats.get */
import { path } from "#api";

export default {
	method: "GET",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/pay-per-use/publisher/usage-stats`,
	query: ["since", "until", "buyer_id", "page", "per_page"],
	errors: {
		400: "BadRequestError",
		403: "ForbiddenError",
		500: "InternalServerError",
	},
} as const;
