/** @generated from zero-trust.devices.posture.logs.list */
import { path } from "#api";

export default {
	method: "GET",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/devices/logs/posture`,
	query: [
		"since",
		"until",
		"device_id",
		"rule_id",
		"os",
		"result",
		"page",
		"per_page",
	],
} as const;
