import { vi } from "vite-plus/test";

/**
 * Stubs for the dry-run path of a generated handler run in a sandbox. Each
 * `prepare` stub returns the request it's given, and `formatDryRun` records
 * its output with that request's body as `body`.
 */
export function previewStubs() {
	const formatDryRun = vi.fn();
	return {
		formatDryRun,
		/** `client.prepare`, for the client from `createCommandClient`. */
		prepare: (_operation: unknown, request: unknown = {}) => request,
		/** `formatDryRun`, `prepareApiRequest` and `prepareRawRequest`, as sandbox globals. */
		globals: {
			formatDryRun: async ({
				request,
				...output
			}: {
				request?: { body?: unknown };
			}) => {
				formatDryRun({ ...output, body: request?.body });
			},
			prepareApiRequest: (
				_client: unknown,
				_method: string,
				_path: string,
				options: unknown = {}
			) => options,
			prepareRawRequest: async (_path: string, options: unknown) => options,
		},
	};
}
