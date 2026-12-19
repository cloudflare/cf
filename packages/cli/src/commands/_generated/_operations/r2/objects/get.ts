/** @generated from r2.objects.get */
import { path, pathSegments } from "#api";

export default {
	method: "GET",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/r2/buckets/${request.bucket_name}/objects/${pathSegments(request.object_key)}`,
	headers: ["cf-r2-jurisdiction", "If-None-Match", "If-Modified-Since"],
	response: "binary-response",
} as const;
