/** @generated from api-security.session-identifier.delete */
import { path } from "#api";

export default {
	method: "DELETE",
	path: (request: Record<string, unknown>) =>
		path`/zones/${request.zone_id}/session_identifier`,
	headers: ["If-Match"],
	errors: {
		412: "PreconditionFailedError",
	},
} as const;
