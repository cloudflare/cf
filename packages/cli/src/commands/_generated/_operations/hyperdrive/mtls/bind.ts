/** @generated from hyperdrive.mtls.bind */
import { path } from "#api";

export default {
	method: "POST",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/hyperdrive/mtls/bind`,
	body: "json",
} as const;
