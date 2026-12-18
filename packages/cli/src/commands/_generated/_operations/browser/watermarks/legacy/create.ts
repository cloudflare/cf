/** @generated from browser.watermarks.legacy.create */
import { path } from "#api";

export default {
	method: "POST",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/browser-isolation/watermarks`,
	pathParams: ["account_id"],
	body: "form",
	errors: {
		400: "BadRequestError",
		401: "UnauthorizedError",
		403: "ForbiddenError",
		422: "UnprocessableEntityError",
		500: "InternalServerError",
	},
} as const;
