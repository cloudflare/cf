/** @generated from zero-trust.gateway.profiles.update */
import { path } from "#api";

export default {
	method: "PUT",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/gateway/profiles/${request.profile_id}`,
	body: "json",
} as const;
