/** @generated from zero-trust.gateway.profiles.delete */
import { path } from "#api";

export default {
	method: "DELETE",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/gateway/profiles/${request.profile_id}`,
} as const;
