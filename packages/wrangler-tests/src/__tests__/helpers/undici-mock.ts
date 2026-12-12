import { Dispatcher1Wrapper } from "../../../node_modules/undici/index.js";
import type { Dispatcher } from "undici";

// The compiled cf test bundle keeps undici external. Route its fetch calls
// through the current global implementation so MSW can intercept them, while
// preserving Undici's remaining exports for code and tests that use them.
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
