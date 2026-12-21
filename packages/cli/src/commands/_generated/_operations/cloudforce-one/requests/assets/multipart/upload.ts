/** @generated from cloudforce-one.requests.assets.multipart.upload */
import { path } from "#api";

export default {
	method: "PUT",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/cloudforce-one/v2/requests/${request.project_type}/${request.request_id}/assets/multipart/parts/${request.part_number}`,
	query: ["key", "upload_id"],
	body: "json",
	contentType: "application/octet-stream",
	errors: {
		400: "BadRequestError",
		403: "ForbiddenError",
		413: "ContentTooLargeError",
	},
} as const;
