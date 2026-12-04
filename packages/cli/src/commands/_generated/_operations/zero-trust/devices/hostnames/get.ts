/** @generated from zero-trust.devices.hostnames.get */
import { path } from "#api";

export default {
	method: "GET",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/warp/${request.tunnel_id}/hostnames/${request.hostname_id}`,
} as const;
