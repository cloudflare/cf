import { Dispatcher1Wrapper } from "../../../node_modules/undici/index.js";
import type { Dispatcher } from "undici";

// Keep Undici's API while routing fetch through the implementation MSW intercepts.
export * from "../../../node_modules/undici/index.js";

export const fetch: typeof globalThis.fetch = (input, init) => {
	const dispatcher = (
		init as (RequestInit & { dispatcher?: Dispatcher }) | undefined
	)?.dispatcher;
	// Node's built-in fetch still uses the legacy dispatcher protocol.
	const requestInit = dispatcher
		? { ...init, dispatcher: new Dispatcher1Wrapper(dispatcher) }
		: init;
	return globalThis.fetch(input, requestInit);
};
export const FormData = globalThis.FormData;
export const Headers = globalThis.Headers;
export const Request = globalThis.Request;
export const Response = globalThis.Response;
