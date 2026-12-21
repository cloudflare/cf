/** @generated from ai-gateway.catalog.models.schemas.get */
import { path } from "#api";

export default {
	method: "GET",
	path: (request: Record<string, unknown>) =>
		path`/ai/catalog/models/${request.author}/${request.name}/schema`,
	errors: {
		400: "BadRequestError",
		404: "NotFoundError",
		429: "TooManyRequestsError",
		500: "InternalServerError",
		503: "ServiceUnavailableError",
	},
} as const;
