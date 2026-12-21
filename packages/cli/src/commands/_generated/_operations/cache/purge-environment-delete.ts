/** @generated from cache.purge-environment-delete */
import { path } from "#api";

export default {
	method: "DELETE",
	path: (request: Record<string, unknown>) =>
		path`/zones/${request.zone_id}/environments/${request.environment_id}/purge_cache`,
	body: "json",
} as const;
