/** @generated from cloudforce-one.threat-intel.events.bulk-delete */
import { path } from "#api";

export default {
	method: "DELETE",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/cloudforce-one/events/datasets/${request.dataset_id}/events`,
	query: ["eventIds"],
	errors: {
		400: "BadRequestError",
	},
} as const;
