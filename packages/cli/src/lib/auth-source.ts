import { AsyncLocalStorage } from "node:async_hooks";

type CredentialSource =
	| { method: "oauth"; profile: string }
	| { method: "api-token"; variable: "CLOUDFLARE_API_TOKEN" | "CF_API_TOKEN" };

export const commandAuth = new AsyncLocalStorage<{
	product?: string;
	source?: CredentialSource;
}>();

export function apiTokenVariable(): "CLOUDFLARE_API_TOKEN" | "CF_API_TOKEN" {
	return process.env.CLOUDFLARE_API_TOKEN
		? "CLOUDFLARE_API_TOKEN"
		: "CF_API_TOKEN";
}

export function recordCredentialSource(source: CredentialSource): void {
	const context = commandAuth.getStore();
	if (context) {
		context.source = source;
	}
}
