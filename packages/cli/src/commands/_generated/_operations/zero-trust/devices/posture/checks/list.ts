/** @generated from zero-trust.devices.posture.checks.list */
import { path } from "#api";

export default {
	method: "GET",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/devices/physical-devices/${request.device_id}/posture/check`,
	query: ["posture_category", "platform", "enrich", "page", "per_page"],
} as const;
