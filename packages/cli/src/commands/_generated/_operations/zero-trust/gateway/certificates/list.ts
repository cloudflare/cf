/** @generated from zero-trust.gateway.certificates.list */
import { path } from "#api";

export default {
	method: "GET",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/gateway/certificates`,
	query: ["key_type", "key_type_ne"],
} as const;
