import operation from "../../_operations/browser-run/crawl/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/browser-run.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import {
	compactBody,
	parseBody,
	parseJsonMap,
	parseObjectArray,
} from "#lib/body-parser.js";
import { validateBodyUnions } from "#lib/body-unions.js";
import { formatDryRun } from "#lib/dry-run.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 browser-run crawl create\n\nStarts a crawl job for the provided URL and its children. Check available options like `gotoOptions` and `waitFor*` to control page load behaviour."
		)
		.option("cache-ttl", {
			type: "number",
			description: "Cache TTL default is 5s. Set to 0 to disable.",
			defaultDescription: "5",
		})
		.coerce("cache-ttl", finiteNumber("--cache-ttl"))
		.option("action-timeout", {
			type: "number",
			description:
				"The maximum duration allowed for the browser action to complete after the page has loaded (such as taking screenshots, extracting content, or generating PDFs). If this time limit is exceeded, the action stops and returns a timeout error.",
		})
		.coerce("action-timeout", finiteNumber("--action-timeout"))
		.option("add-script-tag", {
			type: "string",
			description:
				'Adds a script element into the page with the desired URL or content. Provide as a JSON array of objects. Shape: [{"content"?: string, "id"?: string, "type"?: string, "url"?: string}]. ? marks optional keys.',
		})
		.option("add-style-tag", {
			type: "string",
			description:
				'Adds a `<link rel="stylesheet">` tag into the page with the desired URL or a `<style type="text/css">` tag with the content. Provide as a JSON array of objects. Shape: [{"content"?: string, "url"?: string}]. ? marks optional keys.',
		})
		.option("allow-request-pattern", {
			type: "string",
			array: true,
			description:
				"Only allow requests that match the provided regex patterns, eg. '/^.*\\.(css)'. Reject rules are applied first.",
		})
		.option("allow-resource-types", {
			type: "string",
			array: true,
			description:
				"Only allow requests that match the provided resource types, eg. 'image' or 'script'. Reject rules are applied first.",
		})
		.option("authenticate-password", {
			type: "string",
			description: "The authenticate.password field",
		})
		.option("authenticate-username", {
			type: "string",
			description: "The authenticate.username field",
		})
		.option("best-attempt", {
			type: "boolean",
			description: "Attempt to proceed when 'awaited' events fail or timeout.",
		})
		.option("browser", {
			type: "string",
			description:
				"Rendering backend for this crawl. Set to `kitesurf` to render pages with Kitesurf (beta). Only valid when `render` is `true`.",
			choices: ["kitesurf"],
		})
		.option("content-use", {
			type: "string",
			description:
				"Intended content use level to respect the `use` Content-Signal directive in robots.txt. Levels (least to most permissive): 'reference', 'full'. A URL is disallowed when the publisher's declared `use` level is lower than this intent. Learn more: https://contentsignals.org/. Default: 'full'.",
			choices: ["reference", "full"],
		})
		.option("cookies", {
			type: "string",
			description:
				'Check [options](https://pptr.dev/api/puppeteer.page.setcookie). Provide as a JSON array of objects. Shape: [{"name": string, "value": string, "domain"?: string, "expires"?: number, "httpOnly"?: boolean, ...more}]. ? marks optional keys.',
		})
		.option("crawl-purposes", {
			type: "string",
			array: true,
			description:
				"List of crawl purposes to respect Content-Signal directives in robots.txt. Allowed values: 'search', 'ai-input', 'ai-train'. Learn more: https://contentsignals.org/. Default: ['search', 'ai-input', 'ai-train'].",
		})
		.option("depth", {
			type: "number",
			description:
				"Maximum number of levels deep the crawler will traverse from the starting URL.",
		})
		.coerce("depth", finiteNumber("--depth"))
		.option("emulate-media-type", {
			type: "string",
			description: "The emulateMediaType field",
		})
		.option("formats", {
			type: "string",
			array: true,
			description: "Formats to return. Default is `html`.",
		})
		.option("goto-options-referer", {
			type: "string",
			description: "The gotoOptions.referer field",
		})
		.option("goto-options-referrer-policy", {
			type: "string",
			description: "The gotoOptions.referrerPolicy field",
		})
		.option("goto-options-timeout", {
			type: "number",
			description: "The gotoOptions.timeout field",
		})
		.coerce("goto-options-timeout", finiteNumber("--goto-options-timeout"))
		.option("json-options-custom-ai", {
			type: "string",
			description:
				'Optional list of custom AI models to use for the request. The models will be tried in the order provided, and in case a model returns an error, the next one will be used as fallback. Provide as a JSON array of objects. Shape: [{"model": string, "authorization"?: string}]. ? marks optional keys.',
		})
		.option("json-options-prompt", {
			type: "string",
			description: "The jsonOptions.prompt field",
		})
		.option("json-options-response-format-json-schema", {
			type: "string",
			description:
				'Schema for the response format. More information here: https://developers.cloudflare.com/workers-ai/json-mode/. Provide as a JSON object. Shape: {"<key>": unknown}.',
		})
		.option("json-options-response-format-type", {
			type: "string",
			description: "The jsonOptions.response_format.type field",
		})
		.option("limit", {
			type: "number",
			description: "Maximum number of URLs to crawl.",
		})
		.coerce("limit", finiteNumber("--limit"))
		.option("max-age", {
			type: "number",
			description:
				"Maximum age of a resource that can be returned from cache in seconds. Default is 1 day.",
		})
		.coerce("max-age", finiteNumber("--max-age"))
		.option("modified-since", {
			type: "number",
			description:
				"Unix timestamp (seconds since epoch) indicating to only crawl pages that were modified since this time. For sitemap URLs with a lastmod field, this is compared directly. For other URLs, the crawler will use If-Modified-Since header when fetching. URLs without modification information (no lastmod in sitemap and no Last-Modified header support) will be crawled. Note: This works in conjunction with maxAge - both filters must pass for a cached resource to be used. Must be within the last year and not in the future.",
		})
		.coerce("modified-since", finiteNumber("--modified-since"))
		.option("options-exclude-patterns", {
			type: "string",
			array: true,
			description:
				"Exclude links matching the provided wildcard patterns in the crawl job. Example: 'https://example.com/privacy/**'.",
		})
		.option("options-include-external-links", {
			type: "boolean",
			description:
				"Include external links in the crawl job. If set to true, includeSubdomains is ignored.",
		})
		.option("options-include-patterns", {
			type: "string",
			array: true,
			description:
				"Include only links matching the provided wildcard patterns in the crawl job. Include patterns are evaluated before exclude patterns. URLs that match any of the specified include patterns will be included in the crawl job. Example: 'https://example.com/blog/**'.",
		})
		.option("options-include-subdomains", {
			type: "boolean",
			description:
				"Include links to subdomains in the crawl job. This option is ignored if includeExternalLinks is true.",
		})
		.option("reject-request-pattern", {
			type: "string",
			array: true,
			description:
				"Block undesired requests that match the provided regex patterns, eg. '/^.*\\.(css)'.",
		})
		.option("reject-resource-types", {
			type: "string",
			array: true,
			description:
				"Block undesired requests that match the provided resource types, eg. 'image' or 'script'.",
		})
		.option("render", {
			type: "boolean",
			description:
				"Whether to render the page or fetch static content. True by default.",
		})
		.option("set-extra-httpheaders", {
			type: "string",
			description:
				'The setExtraHTTPHeaders field. Provide as a JSON object. Shape: {"<key>": string}.',
		})
		.option("set-java-script-enabled", {
			type: "boolean",
			description: "The setJavaScriptEnabled field",
		})
		.option("source", {
			type: "string",
			description:
				"Source of links to crawl. 'sitemaps' - only crawl URLs from sitemaps, 'links' - only crawl URLs scraped from pages, 'all' - crawl both sitemap and scraped links (default).",
			choices: ["sitemaps", "links", "all"],
		})
		.option("url", {
			type: "string",
			description: "URL to navigate to, eg. `https://example.com`.",
		})
		.option("viewport-device-scale-factor", {
			type: "number",
			description: "The viewport.deviceScaleFactor field",
		})
		.coerce(
			"viewport-device-scale-factor",
			finiteNumber("--viewport-device-scale-factor")
		)
		.option("viewport-has-touch", {
			type: "boolean",
			description: "The viewport.hasTouch field",
		})
		.option("viewport-height", {
			type: "number",
			description: "The viewport.height field",
		})
		.coerce("viewport-height", finiteNumber("--viewport-height"))
		.option("viewport-is-landscape", {
			type: "boolean",
			description: "The viewport.isLandscape field",
		})
		.option("viewport-is-mobile", {
			type: "boolean",
			description: "The viewport.isMobile field",
		})
		.option("viewport-width", {
			type: "number",
			description: "The viewport.width field",
		})
		.coerce("viewport-width", finiteNumber("--viewport-width"))
		.option("wait-for-selector-hidden", {
			type: "boolean",
			description: "The waitForSelector.hidden field",
		})
		.option("wait-for-selector-selector", {
			type: "string",
			description: "The waitForSelector.selector field",
		})
		.option("wait-for-selector-timeout", {
			type: "number",
			description: "The waitForSelector.timeout field",
		})
		.coerce(
			"wait-for-selector-timeout",
			finiteNumber("--wait-for-selector-timeout")
		)
		.option("wait-for-selector-visible", {
			type: "boolean",
			description: "The waitForSelector.visible field",
		})
		.option("wait-for-timeout", {
			type: "number",
			description:
				"Waits for a specified timeout before continuing. Must be less than `actionTimeout`, which is 60000 ms when unset.",
		})
		.coerce("wait-for-timeout", finiteNumber("--wait-for-timeout"))
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		})
		.option("body", {
			type: "string",
			description: "Raw JSON request body (bypasses individual flags)",
		});
}

type Args = InferArgs<typeof builder>;
const bodyUnions: Parameters<typeof validateBodyUnions>[1] = [
	{
		path: [],
		alternatives: [
			{
				type: "object",
				properties: {
					actionTimeout: { type: "number" },
					addScriptTag: {
						type: "array",
						items: {
							type: "object",
							properties: {
								content: { type: "string" },
								id: { type: "string" },
								type: { type: "string" },
								url: { type: "string" },
							},
							required: [],
							additionalProperties: false,
						},
					},
					addStyleTag: {
						type: "array",
						items: {
							type: "object",
							properties: {
								content: { type: "string" },
								url: { type: "string" },
							},
							required: [],
							additionalProperties: false,
						},
					},
					allowRequestPattern: { type: "array", items: { type: "string" } },
					allowResourceTypes: {
						type: "array",
						items: {
							enum: [
								"document",
								"stylesheet",
								"image",
								"media",
								"font",
								"script",
								"texttrack",
								"xhr",
								"fetch",
								"prefetch",
								"eventsource",
								"websocket",
								"manifest",
								"signedexchange",
								"ping",
								"cspviolationreport",
								"preflight",
								"other",
							],
						},
					},
					authenticate: {
						type: "object",
						properties: {
							password: { type: "string" },
							username: { type: "string" },
						},
						required: ["password", "username"],
						additionalProperties: false,
					},
					bestAttempt: { type: "boolean" },
					browser: { enum: ["kitesurf"] },
					contentUse: { enum: ["reference", "full"] },
					cookies: {
						type: "array",
						items: {
							type: "object",
							properties: {
								domain: { type: "string" },
								expires: { type: "number" },
								httpOnly: { type: "boolean" },
								name: { type: "string" },
								partitionKey: { type: "string" },
								path: { type: "string" },
								priority: { enum: ["Low", "Medium", "High"] },
								sameParty: { type: "boolean" },
								sameSite: { enum: ["Strict", "Lax", "None"] },
								secure: { type: "boolean" },
								sourcePort: { type: "number" },
								sourceScheme: { enum: ["Unset", "NonSecure", "Secure"] },
								url: { type: "string" },
								value: { type: "string" },
							},
							required: ["name", "value"],
							additionalProperties: false,
						},
					},
					crawlPurposes: {
						type: "array",
						items: { enum: ["search", "ai-input", "ai-train"] },
						maxItems: 3,
					},
					depth: { type: "number" },
					emulateMediaType: { type: "string" },
					formats: {
						type: "array",
						items: { enum: ["html", "markdown", "json"] },
					},
					gotoOptions: {
						type: "object",
						properties: {
							referer: { type: "string" },
							referrerPolicy: { type: "string" },
							timeout: { type: "number" },
							waitUntil: {
								anyOf: [
									{
										type: "array",
										items: {
											enum: [
												"load",
												"domcontentloaded",
												"networkidle0",
												"networkidle2",
											],
										},
									},
									{
										enum: [
											"load",
											"domcontentloaded",
											"networkidle0",
											"networkidle2",
										],
									},
								],
							},
						},
						required: [],
						additionalProperties: false,
					},
					jsonOptions: {
						type: "object",
						properties: {
							custom_ai: {
								type: "array",
								items: {
									type: "object",
									properties: {
										authorization: { type: "string" },
										model: { type: "string" },
									},
									required: ["model"],
									additionalProperties: false,
								},
							},
							prompt: { type: "string" },
							response_format: {
								type: "object",
								properties: {
									json_schema: {
										anyOf: [
											{
												type: "object",
												properties: {},
												required: [],
												additionalProperties: {},
											},
											{ type: "null" },
										],
									},
									type: { type: "string" },
								},
								required: ["type"],
								additionalProperties: false,
							},
						},
						required: [],
						additionalProperties: false,
					},
					limit: { type: "number" },
					maxAge: { type: "number" },
					modifiedSince: { type: "number" },
					options: {
						type: "object",
						properties: {
							excludePatterns: {
								type: "array",
								items: { type: "string" },
								maxItems: 100,
							},
							includeExternalLinks: { type: "boolean" },
							includePatterns: {
								type: "array",
								items: { type: "string" },
								maxItems: 100,
							},
							includeSubdomains: { type: "boolean" },
						},
						required: [],
						additionalProperties: false,
					},
					rejectRequestPattern: { type: "array", items: { type: "string" } },
					rejectResourceTypes: {
						type: "array",
						items: {
							enum: [
								"document",
								"stylesheet",
								"image",
								"media",
								"font",
								"script",
								"texttrack",
								"xhr",
								"fetch",
								"prefetch",
								"eventsource",
								"websocket",
								"manifest",
								"signedexchange",
								"ping",
								"cspviolationreport",
								"preflight",
								"other",
							],
						},
					},
					render: { enum: [true] },
					setExtraHTTPHeaders: {
						type: "object",
						properties: {},
						required: [],
						additionalProperties: { type: "string" },
					},
					setJavaScriptEnabled: { type: "boolean" },
					source: { enum: ["sitemaps", "links", "all"] },
					url: { type: "string" },
					viewport: {
						type: "object",
						properties: {
							deviceScaleFactor: { type: "number" },
							hasTouch: { type: "boolean" },
							height: { type: "number" },
							isLandscape: { type: "boolean" },
							isMobile: { type: "boolean" },
							width: { type: "number" },
						},
						required: ["height", "width"],
						additionalProperties: false,
					},
					waitForSelector: {
						type: "object",
						properties: {
							hidden: { enum: [true] },
							selector: { type: "string" },
							timeout: { type: "number" },
							visible: { enum: [true] },
						},
						required: ["selector"],
						additionalProperties: false,
					},
					waitForTimeout: { type: "number" },
				},
				required: ["url"],
				additionalProperties: false,
			},
			{
				type: "object",
				properties: {
					contentUse: { enum: ["reference", "full"] },
					crawlPurposes: {
						type: "array",
						items: { enum: ["search", "ai-input", "ai-train"] },
						maxItems: 3,
					},
					depth: { type: "number" },
					formats: {
						type: "array",
						items: { enum: ["html", "markdown", "json"] },
					},
					jsonOptions: {
						type: "object",
						properties: {
							custom_ai: {
								type: "array",
								items: {
									type: "object",
									properties: {
										authorization: { type: "string" },
										model: { type: "string" },
									},
									required: ["model"],
									additionalProperties: false,
								},
							},
							prompt: { type: "string" },
							response_format: {
								type: "object",
								properties: {
									json_schema: {
										anyOf: [
											{
												type: "object",
												properties: {},
												required: [],
												additionalProperties: {},
											},
											{ type: "null" },
										],
									},
									type: { type: "string" },
								},
								required: ["type"],
								additionalProperties: false,
							},
						},
						required: [],
						additionalProperties: false,
					},
					limit: { type: "number" },
					maxAge: { type: "number" },
					modifiedSince: { type: "number" },
					options: {
						type: "object",
						properties: {
							excludePatterns: {
								type: "array",
								items: { type: "string" },
								maxItems: 100,
							},
							includeExternalLinks: { type: "boolean" },
							includePatterns: {
								type: "array",
								items: { type: "string" },
								maxItems: 100,
							},
							includeSubdomains: { type: "boolean" },
						},
						required: [],
						additionalProperties: false,
					},
					render: { enum: [false] },
					source: { enum: ["sitemaps", "links", "all"] },
					url: { type: "string" },
				},
				required: ["render", "url"],
				additionalProperties: false,
			},
		],
		flags: [
			{ path: ["actionTimeout"], name: "--action-timeout" },
			{ path: ["addScriptTag"], name: "--add-script-tag" },
			{ path: ["addStyleTag"], name: "--add-style-tag" },
			{ path: ["allowRequestPattern"], name: "--allow-request-pattern" },
			{ path: ["allowResourceTypes"], name: "--allow-resource-types" },
			{ path: ["authenticate", "password"], name: "--authenticate-password" },
			{ path: ["authenticate", "username"], name: "--authenticate-username" },
			{ path: ["bestAttempt"], name: "--best-attempt" },
			{ path: ["browser"], name: "--browser" },
			{ path: ["contentUse"], name: "--content-use" },
			{ path: ["cookies"], name: "--cookies" },
			{ path: ["crawlPurposes"], name: "--crawl-purposes" },
			{ path: ["depth"], name: "--depth" },
			{ path: ["emulateMediaType"], name: "--emulate-media-type" },
			{ path: ["formats"], name: "--formats" },
			{ path: ["gotoOptions", "referer"], name: "--goto-options-referer" },
			{
				path: ["gotoOptions", "referrerPolicy"],
				name: "--goto-options-referrer-policy",
			},
			{ path: ["gotoOptions", "timeout"], name: "--goto-options-timeout" },
			{ path: ["jsonOptions", "custom_ai"], name: "--json-options-custom-ai" },
			{ path: ["jsonOptions", "prompt"], name: "--json-options-prompt" },
			{
				path: ["jsonOptions", "response_format", "json_schema"],
				name: "--json-options-response-format-json-schema",
			},
			{
				path: ["jsonOptions", "response_format", "type"],
				name: "--json-options-response-format-type",
			},
			{ path: ["limit"], name: "--limit" },
			{ path: ["maxAge"], name: "--max-age" },
			{ path: ["modifiedSince"], name: "--modified-since" },
			{
				path: ["options", "excludePatterns"],
				name: "--options-exclude-patterns",
			},
			{
				path: ["options", "includeExternalLinks"],
				name: "--options-include-external-links",
			},
			{
				path: ["options", "includePatterns"],
				name: "--options-include-patterns",
			},
			{
				path: ["options", "includeSubdomains"],
				name: "--options-include-subdomains",
			},
			{ path: ["rejectRequestPattern"], name: "--reject-request-pattern" },
			{ path: ["rejectResourceTypes"], name: "--reject-resource-types" },
			{ path: ["render"], name: "--render" },
			{ path: ["setExtraHTTPHeaders"], name: "--set-extra-httpheaders" },
			{ path: ["setJavaScriptEnabled"], name: "--set-java-script-enabled" },
			{ path: ["source"], name: "--source" },
			{ path: ["url"], name: "--url" },
			{
				path: ["viewport", "deviceScaleFactor"],
				name: "--viewport-device-scale-factor",
			},
			{ path: ["viewport", "hasTouch"], name: "--viewport-has-touch" },
			{ path: ["viewport", "height"], name: "--viewport-height" },
			{ path: ["viewport", "isLandscape"], name: "--viewport-is-landscape" },
			{ path: ["viewport", "isMobile"], name: "--viewport-is-mobile" },
			{ path: ["viewport", "width"], name: "--viewport-width" },
			{
				path: ["waitForSelector", "hidden"],
				name: "--wait-for-selector-hidden",
			},
			{
				path: ["waitForSelector", "selector"],
				name: "--wait-for-selector-selector",
			},
			{
				path: ["waitForSelector", "timeout"],
				name: "--wait-for-selector-timeout",
			},
			{
				path: ["waitForSelector", "visible"],
				name: "--wait-for-selector-visible",
			},
			{ path: ["waitForTimeout"], name: "--wait-for-timeout" },
		],
	},
];

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create",
	describe: "Crawl websites.",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "browser-run crawl create",
				classification: {
					safeFlags: [
						"best-attempt",
						"browser",
						"content-use",
						"options-include-external-links",
						"options-include-subdomains",
						"render",
						"set-java-script-enabled",
						"source",
						"viewport-has-touch",
						"viewport-is-landscape",
						"viewport-is-mobile",
						"wait-for-selector-hidden",
						"wait-for-selector-visible",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					cacheTTL: argv["cache-ttl"],
				};
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf browser-run crawl create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/browser-rendering/crawl`,
						pathParams: {},
						query: queryParams,
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: validateBodyUnions(
										compactBody(
											{
												actionTimeout: argv["action-timeout"],
												addScriptTag: parseObjectArray(
													argv["add-script-tag"],
													"add-script-tag"
												),
												addStyleTag: parseObjectArray(
													argv["add-style-tag"],
													"add-style-tag"
												),
												allowRequestPattern: argv["allow-request-pattern"],
												allowResourceTypes: argv["allow-resource-types"],
												authenticate: {
													password: argv["authenticate-password"],
													username: argv["authenticate-username"],
												},
												bestAttempt: argv["best-attempt"],
												browser: argv["browser"],
												contentUse: argv["content-use"],
												cookies: parseObjectArray(argv["cookies"], "cookies"),
												crawlPurposes: argv["crawl-purposes"],
												depth: argv["depth"],
												emulateMediaType: argv["emulate-media-type"],
												formats: argv["formats"],
												gotoOptions: {
													referer: argv["goto-options-referer"],
													referrerPolicy: argv["goto-options-referrer-policy"],
													timeout: argv["goto-options-timeout"],
												},
												jsonOptions: {
													custom_ai: parseObjectArray(
														argv["json-options-custom-ai"],
														"json-options-custom-ai"
													),
													prompt: argv["json-options-prompt"],
													response_format: {
														json_schema: parseJsonMap(
															argv["json-options-response-format-json-schema"],
															"json-options-response-format-json-schema"
														),
														type: argv["json-options-response-format-type"],
													},
												},
												limit: argv["limit"],
												maxAge: argv["max-age"],
												modifiedSince: argv["modified-since"],
												options: {
													excludePatterns: argv["options-exclude-patterns"],
													includeExternalLinks:
														argv["options-include-external-links"],
													includePatterns: argv["options-include-patterns"],
													includeSubdomains: argv["options-include-subdomains"],
												},
												rejectRequestPattern: argv["reject-request-pattern"],
												rejectResourceTypes: argv["reject-resource-types"],
												render: argv["render"],
												setExtraHTTPHeaders: parseJsonMap(
													argv["set-extra-httpheaders"],
													"set-extra-httpheaders"
												),
												setJavaScriptEnabled: argv["set-java-script-enabled"],
												source: argv["source"],
												url: argv["url"],
												viewport: {
													deviceScaleFactor:
														argv["viewport-device-scale-factor"],
													hasTouch: argv["viewport-has-touch"],
													height: argv["viewport-height"],
													isLandscape: argv["viewport-is-landscape"],
													isMobile: argv["viewport-is-mobile"],
													width: argv["viewport-width"],
												},
												waitForSelector: {
													hidden: argv["wait-for-selector-hidden"],
													selector: argv["wait-for-selector-selector"],
													timeout: argv["wait-for-selector-timeout"],
													visible: argv["wait-for-selector-visible"],
												},
												waitForTimeout: argv["wait-for-timeout"],
											},
											[
												["jsonOptions", "response_format", "json_schema"],
												["setExtraHTTPHeaders"],
											]
										),
										bodyUnions
									),
						sensitiveBodyPaths: [["authenticate", "password"]],
					});
					return;
				}
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);
				const accountId = argv.local ? LOCAL_ACCOUNT_ID : await getAccountId();
				argv.accountId = accountId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					const qs = new URLSearchParams(
						Object.entries(queryParams)
							.filter(([, v]) => v !== undefined)
							.map(([k, v]) => [k, String(v)])
					).toString();
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							...queryParams,
						})
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody(
					{
						actionTimeout: argv["action-timeout"],
						addScriptTag: parseObjectArray(
							argv["add-script-tag"],
							"add-script-tag"
						),
						addStyleTag: parseObjectArray(
							argv["add-style-tag"],
							"add-style-tag"
						),
						allowRequestPattern: argv["allow-request-pattern"],
						allowResourceTypes: argv["allow-resource-types"],
						authenticate: {
							password: argv["authenticate-password"],
							username: argv["authenticate-username"],
						},
						bestAttempt: argv["best-attempt"],
						browser: argv["browser"],
						contentUse: argv["content-use"],
						cookies: parseObjectArray(argv["cookies"], "cookies"),
						crawlPurposes: argv["crawl-purposes"],
						depth: argv["depth"],
						emulateMediaType: argv["emulate-media-type"],
						formats: argv["formats"],
						gotoOptions: {
							referer: argv["goto-options-referer"],
							referrerPolicy: argv["goto-options-referrer-policy"],
							timeout: argv["goto-options-timeout"],
						},
						jsonOptions: {
							custom_ai: parseObjectArray(
								argv["json-options-custom-ai"],
								"json-options-custom-ai"
							),
							prompt: argv["json-options-prompt"],
							response_format: {
								json_schema: parseJsonMap(
									argv["json-options-response-format-json-schema"],
									"json-options-response-format-json-schema"
								),
								type: argv["json-options-response-format-type"],
							},
						},
						limit: argv["limit"],
						maxAge: argv["max-age"],
						modifiedSince: argv["modified-since"],
						options: {
							excludePatterns: argv["options-exclude-patterns"],
							includeExternalLinks: argv["options-include-external-links"],
							includePatterns: argv["options-include-patterns"],
							includeSubdomains: argv["options-include-subdomains"],
						},
						rejectRequestPattern: argv["reject-request-pattern"],
						rejectResourceTypes: argv["reject-resource-types"],
						render: argv["render"],
						setExtraHTTPHeaders: parseJsonMap(
							argv["set-extra-httpheaders"],
							"set-extra-httpheaders"
						),
						setJavaScriptEnabled: argv["set-java-script-enabled"],
						source: argv["source"],
						url: argv["url"],
						viewport: {
							deviceScaleFactor: argv["viewport-device-scale-factor"],
							hasTouch: argv["viewport-has-touch"],
							height: argv["viewport-height"],
							isLandscape: argv["viewport-is-landscape"],
							isMobile: argv["viewport-is-mobile"],
							width: argv["viewport-width"],
						},
						waitForSelector: {
							hidden: argv["wait-for-selector-hidden"],
							selector: argv["wait-for-selector-selector"],
							timeout: argv["wait-for-selector-timeout"],
							visible: argv["wait-for-selector-visible"],
						},
						waitForTimeout: argv["wait-for-timeout"],
					},
					[
						["jsonOptions", "response_format", "json_schema"],
						["setExtraHTTPHeaders"],
					]
				);
				validateBodyUnions(bodyData, bodyUnions);
				const qs = new URLSearchParams(
					Object.entries(queryParams)
						.filter(([, v]) => v !== undefined)
						.map(([k, v]) => [k, String(v)])
				).toString();
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
