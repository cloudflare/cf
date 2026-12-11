import {
	fetchInternalBase,
	fetchKVGetValueBase,
	fetchListResultBase,
	fetchResultBase,
	getSanitizeLogs,
	hasMorePages,
	throwFetchError,
} from "@cloudflare/workers-utils";
import { USER_AGENT } from "../version.js";
import { confirm, prompt, select } from "./dialog.js";
import { log } from "./ui/log.js";
import type { DeployHelpersContext } from "@cloudflare/deploy-helpers";
import type { FetchResult, Logger } from "@cloudflare/workers-utils";

/**
 * Build the deploy-helpers context that `initDeployHelpersContext` needs.
 *
 * deploy-helpers uses module-level globals for fetch/logger/confirm/prompt,
 * set once via `initDeployHelpersContext`. This factory creates cf-specific
 * implementations that bridge cf's auth/UX stack to those globals.
 *
 * The `*Base` functions from workers-utils take explicit (userAgent, logger,
 * credentials) args; the context-bound versions close over them so
 * deploy-helpers callers don't need to thread auth through every call.
 */
export function createDeployContext(authToken: string): DeployHelpersContext {
	const credentials = { apiToken: authToken };
	const userAgent = USER_AGENT;
	const missingInput = () => {
		throw new Error(
			"Run this command in an interactive terminal to provide the required deployment input."
		);
	};

	const isDebug = !!process.env.DEBUG;
	const logger: Logger = {
		loggerLevel: isDebug ? "debug" : "log",
		debug: isDebug
			? (...args: unknown[]) => log.message(args.join(" "))
			: () => {},
		// workers-utils' fetch layer routes potentially-sensitive payloads
		// (request/response bodies, headers, auth tokens) through this
		// channel instead of plain `debug`. Without it, `DEBUG=1` shows the
		// request/response *envelope* but never the body — so a failing API
		// call's actual error message is invisible. Mirror wrangler's
		// convention: redact by default (WRANGLER_LOG_SANITIZE defaults
		// true), include raw payloads only when the user opts in.
		debugWithSanitization: isDebug
			? (label: string, ...args: unknown[]) => {
					if (getSanitizeLogs()) {
						log.message(
							`${label} omitted; set WRANGLER_LOG_SANITIZE=false to include sanitized data`
						);
					} else {
						log.message([label, ...args].join(" "));
					}
				}
			: () => {},
		log: (...args: unknown[]) => log.message(args.join(" ")),
		info: (...args: unknown[]) => log.message(args.join(" ")),
		warn: (...args: unknown[]) => log.warn(args.join(" ")),
		error: (...args: unknown[]) => log.error(args.join(" ")),
	};

	// The fetch closures capture auth credentials and user-agent,
	// delegating to workers-utils' *Base functions. Parameter types
	// come from DeployHelpersContext to avoid global vs undici
	// RequestInit conflicts.
	const ctx: DeployHelpersContext = {
		fetchResult: (complianceConfig, resource, init, queryParams, abortSignal) =>
			fetchResultBase(
				complianceConfig,
				resource,
				init,
				userAgent,
				logger,
				queryParams,
				abortSignal,
				credentials
			),

		fetchListResult: (complianceConfig, resource, init, queryParams) =>
			fetchListResultBase(
				complianceConfig,
				resource,
				init,
				userAgent,
				logger,
				queryParams,
				credentials
			),

		// workers-utils' list helper only follows cursors. Deploy workflows
		// also need complete lists from endpoints that use page numbers.
		fetchPagedListResult: async <ResponseType>(
			...[complianceConfig, resource, init, queryParams]: Parameters<
				DeployHelpersContext["fetchPagedListResult"]
			>
		) => {
			const results: ResponseType[] = [];
			for (let page = 1; ; page++) {
				const pageQuery = new URLSearchParams(queryParams);
				pageQuery.set("page", String(page));
				const {
					response: json,
					status,
					retryAfterMs,
				} = await fetchInternalBase<FetchResult<ResponseType[]>>(
					complianceConfig,
					resource,
					init,
					userAgent,
					logger,
					pageQuery,
					undefined,
					credentials
				);
				if (!json.success) {
					throwFetchError(resource, json, status, retryAfterMs);
				}
				results.push(...json.result);
				if (!hasMorePages(json.result_info)) {
					return results;
				}
			}
		},

		fetchKVGetValue: (complianceConfig, accountId, namespaceId, key) =>
			fetchKVGetValueBase(
				complianceConfig,
				accountId,
				namespaceId,
				key,
				userAgent,
				logger,
				credentials
			),

		logger,

		confirm: (text, options) =>
			confirm(text, {
				defaultValue: options?.defaultValue ?? false,
				onNonInteractive: () =>
					options?.fallbackValue ?? options?.defaultValue ?? false,
			}),

		prompt: (text, options) =>
			prompt(text, {
				defaultValue: options?.defaultValue,
				onNonInteractive: () => options?.defaultValue ?? missingInput(),
			}),

		select: (text, options) =>
			select(text, {
				choices: options.choices,
				defaultOption: options.defaultOption,
				onNonInteractive: () =>
					(options.fallbackOption === undefined
						? undefined
						: options.choices[options.fallbackOption]?.value) ?? missingInput(),
			}),
	};

	return ctx;
}
