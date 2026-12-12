/** @generated from radar.zero-wire.briefings.get */
import { path } from "#api";

export default {
	method: "GET",
	path: (request: Record<string, unknown>) =>
		path`/radar/zero_wire/briefings/${request.slug}`,
	errors: {
		404: "NotFoundError",
	},
} as const;
