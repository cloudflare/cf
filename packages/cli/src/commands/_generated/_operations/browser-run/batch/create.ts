/** @generated from browser-run.batch.create */
import { path } from "#api";

export default {
	method: "POST",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/browser-run/batch`,
	body: "json",
	errors: {
		400: "BadRequestError",
		413: "ContentTooLargeError",
		429: "TooManyRequestsError",
		500: "InternalServerError",
	},
} as const;
