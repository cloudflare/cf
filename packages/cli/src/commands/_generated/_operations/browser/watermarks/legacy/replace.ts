/** @generated from browser.watermarks.legacy.replace */
import { path } from "#api";

export default {
	method: "PUT",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/browser-isolation/watermarks/${request.watermarkId}`,
	pathParams: ["account_id", "watermarkId"],
	body: "form",
	errors: {
		400: "BadRequestError",
		401: "UnauthorizedError",
		403: "ForbiddenError",
		404: "NotFoundError",
		412: "PreconditionFailedError",
		422: "UnprocessableEntityError",
		500: "InternalServerError",
	},
} as const;
