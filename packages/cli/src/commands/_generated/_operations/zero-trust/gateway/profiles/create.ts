/** @generated from zero-trust.gateway.profiles.create */
import { path } from "#api";

export default {
	method: "POST",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/gateway/profiles`,
	body: "json",
} as const;
