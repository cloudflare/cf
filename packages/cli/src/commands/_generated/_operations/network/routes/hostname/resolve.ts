/** @generated from network.routes.hostname.resolve */
import { path } from "#api";

export default {
	method: "GET",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/zerotrust/routes/hostname/resolve/${request.hostname}`,
} as const;
