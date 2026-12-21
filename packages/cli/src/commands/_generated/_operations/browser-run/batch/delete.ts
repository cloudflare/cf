/** @generated from browser-run.batch.delete */
import { path } from "#api";

export default {
	method: "DELETE",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/browser-run/batch/${request.job_id}`,
	errors: {
		404: "NotFoundError",
		500: "InternalServerError",
	},
} as const;
