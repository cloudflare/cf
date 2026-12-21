/** @generated from ai-gateway.catalog.models.list */
export default {
	method: "GET",
	path: () => "/ai/catalog/models",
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
		429: "TooManyRequestsError",
		500: "InternalServerError",
		503: "ServiceUnavailableError",
	},
} as const;
