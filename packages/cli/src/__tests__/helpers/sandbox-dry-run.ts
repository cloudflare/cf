/**
 * Stand-ins for the request helpers a generated handler calls, for tests
 * that run the handler in a sandbox with the transports replaced by stubs.
 *
 * A generated handler shows its request with a preview call for `--dry-run`
 * and sends it with the matching send call otherwise, with the same
 * arguments. Here, a send call calls its stub, and a preview call passes the
 * request part to `preview`: the second argument of `client.preview`, and
 * the options of `previewApiRequest` and `previewRawRequest`.
 */
import { vi } from "vite-plus/test";

// Method syntax, so a stub can declare the request shape it expects.
export interface SandboxStubs {
	send?(operation: unknown, request: unknown): unknown;
	requestApi?(
		client: unknown,
		method: string,
		path: string,
		request?: unknown
	): unknown;
	fetchRawBytes?(path: string, options?: object): unknown;
}

export function sandboxDryRun<Request = { body?: unknown }>(
	stubs: SandboxStubs = {}
) {
	const preview = vi.fn((_request: Request) => {});
	const notStubbed = (name: string) => () => {
		throw new Error(`The test doesn't stub ${name}.`);
	};
	const {
		send = notStubbed("send"),
		requestApi = notStubbed("requestApi"),
		fetchRawBytes = notStubbed("fetchRawBytes"),
	} = stubs;

	/** The client the command gets from `createCommandClient`. */
	const client = {
		send: (operation: unknown, request?: unknown) => send(operation, request),
		preview: async (_operation: unknown, request: unknown) => {
			preview(request as Request);
		},
	};

	/** Globals for the sandbox, besides `createCommandClient`. */
	const globals = {
		requestApi: (
			apiClient: unknown,
			method: string,
			path: string,
			request?: unknown
		) => requestApi(apiClient, method, path, request),
		previewApiRequest: async (
			_client: unknown,
			_method: string,
			_path: string,
			request: unknown
		) => {
			preview(request as Request);
		},
		fetchRawBytes: (path: string, options?: object) =>
			fetchRawBytes(path, options),
		previewRawRequest: async (_path: string, options: object) => {
			preview(options as Request);
		},
	};

	return { preview, client, globals };
}
