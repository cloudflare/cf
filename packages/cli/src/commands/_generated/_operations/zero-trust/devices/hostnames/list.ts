/** @generated from zero-trust.devices.hostnames.list */
import { path } from "#api";

export default {
	method: "GET",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/warp/${request.tunnel_id}/hostnames`,
	query: ["hostname", "canonical", "is_deleted", "per_page", "page"],
} as const;
