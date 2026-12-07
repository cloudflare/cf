/** @generated from zero-trust.gateway.profiles.references */
import { path } from "#api";

export default {
	method: "GET",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/gateway/profiles/${request.profile_id}/references`,
} as const;
