/** @generated from api-security.session-identifier.get */
import { path } from "#api";

export default {
	method: "GET",
	path: (request: Record<string, unknown>) =>
		path`/zones/${request.zone_id}/session_identifier`,
} as const;
