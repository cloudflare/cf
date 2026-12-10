/** @generated from zero-trust.gateway.profiles.get */
import { path } from "#api";

export default {
	method: "GET",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/gateway/profiles/${request.profile_id}`,
} as const;
