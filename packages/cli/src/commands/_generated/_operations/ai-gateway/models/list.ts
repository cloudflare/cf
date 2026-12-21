/** @generated from ai-gateway.models.list */
import { path } from "#api";

export default {
	method: "GET",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/ai/models`,
	query: [
		"search",
		"author",
		"modality",
		"task",
		"provider_id",
		"tags",
		"order_by",
		"order_by_direction",
		"page",
		"per_page",
		"examples",
	],
	errors: {
		400: "BadRequestError",
		401: "UnauthorizedError",
		403: "ForbiddenError",
		500: "InternalServerError",
	},
} as const;
