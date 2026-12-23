/** @generated from browser.watermarks.legacy.get */
import { path } from "#api";

export default {
	method: "GET",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/browser-isolation/watermarks/${request.watermarkId}`,
	query: ["include_logo"],
	errors: {
		400: "BadRequestError",
		401: "UnauthorizedError",
		403: "ForbiddenError",
		404: "NotFoundError",
		422: "UnprocessableEntityError",
		500: "InternalServerError",
	},
} as const;
