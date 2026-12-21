/** @generated from api-security.session-identifier.replace */
import { path } from "#api";

export default {
	method: "PUT",
	path: (request: Record<string, unknown>) =>
		path`/zones/${request.zone_id}/session_identifier`,
	headers: ["If-Match", "If-None-Match"],
	body: "json",
	errors: {
		400: "BadRequestError",
		412: "PreconditionFailedError",
	},
} as const;
