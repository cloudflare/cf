/** @generated from realtime.sfu.apps.rotate-secret */
import { path } from "#api";

export default {
	method: "POST",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/realtime/sfu_apps/${request.app_id}/secrets/rotate`,
	errors: {
		500: "InternalServerError",
	},
} as const;
