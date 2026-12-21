/** @generated from cloudforce-one.requests.assets.multipart.delete */
import { path } from "#api";

export default {
	method: "POST",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/cloudforce-one/v2/requests/${request.project_type}/${request.request_id}/assets/multipart/abort`,
	body: "json",
	errors: {
		403: "ForbiddenError",
	},
} as const;
