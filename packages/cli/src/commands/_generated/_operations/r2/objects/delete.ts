/** @generated from r2.objects.delete */
import { path, pathSegments } from "#api";

export default {
	method: "DELETE",
	path: (request: Record<string, unknown>) =>
		path`/accounts/${request.account_id}/r2/buckets/${request.bucket_name}/objects/${pathSegments(request.object_key)}`,
	headers: ["cf-r2-jurisdiction"],
} as const;
