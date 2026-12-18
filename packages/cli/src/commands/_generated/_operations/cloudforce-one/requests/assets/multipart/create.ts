/** @generated from cloudforce-one.requests.assets.multipart.create */
import { path } from "#api";

export default {
	method: "POST",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/cloudforce-one/v2/requests/${request.project_type}/${request.request_id}/assets/multipart`,
	body: "json",
	errors: {
		404: "NotFoundError",
		413: "ContentTooLargeError",
	},
} as const;
