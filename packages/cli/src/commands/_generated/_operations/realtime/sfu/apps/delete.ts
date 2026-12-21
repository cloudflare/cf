/** @generated from realtime.sfu.apps.delete */
import { path } from "#api";

export default {
	method: "DELETE",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/realtime/sfu_apps/${request.app_id}`,
} as const;
