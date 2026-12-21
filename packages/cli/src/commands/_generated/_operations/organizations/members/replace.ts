/** @generated from organizations.members.replace */
import { path } from "#api";

export default {
	method: "PUT",
	path: (request: Record<string, unknown>) =>
		path`/organizations/${request.organization_id}/members/${request.member_id}`,
	body: "json",
} as const;
