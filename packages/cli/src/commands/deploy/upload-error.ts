import { APIError } from "@cloudflare/workers-utils";
import { omitPermissionHint } from "../../lib/errors.js";

export function rethrowWorkerUploadError(error: unknown): never {
	// Only Worker uploads give this code the meaning "account Worker limit".
	if (
		error instanceof APIError &&
		error.status === 403 &&
		error.code === 10037
	) {
		omitPermissionHint(error);
	}
	throw error;
}
