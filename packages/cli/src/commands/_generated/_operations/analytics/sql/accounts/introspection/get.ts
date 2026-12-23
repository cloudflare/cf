/** @generated from analytics.sql.accounts.introspection.get */
import { path } from "#api";

export default {
	method: "GET",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/analytics/sql/introspection`,
	query: [
		"include_columns",
		"include_custom_attributes",
		"include_attributes",
		"include_wae",
		"include_lex",
		"dataset_name",
	],
	errors: {
		400: "BadRequestError",
		403: "ForbiddenError",
		422: "UnprocessableEntityError",
		500: "InternalServerError",
		503: "ServiceUnavailableError",
	},
} as const;
