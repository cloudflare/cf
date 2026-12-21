/** @generated from cache.purge-delete */
import { path } from "#api";

export default {
	method: "DELETE",
	path: (request: Record<string, unknown>) =>
		path`/zones/${request.zone_id}/purge_cache`,
	body: "json",
} as const;
