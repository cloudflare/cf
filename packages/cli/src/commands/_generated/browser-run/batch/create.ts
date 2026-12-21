import operation from "../../_operations/browser-run/batch/create.js";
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
	parseScalarValue,
} from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 browser-run batch create\n\nStarts an asynchronous batch job that renders each supplied URL and returns the requested formats."
		),
		{
			browser: {
				type: "string",
				description:
					"Rendering backend for this batch job. Set to `kitesurf` to use Kitesurf (beta).",
				choices: ["kitesurf"],
			},
			"content-use": {
				type: "string",
				description:
					"Intended content use level to respect the `use` Content-Signal directive in robots.txt. Levels (least to most permissive): 'reference', 'full'. A URL is disallowed when the publisher's declared `use` level is lower than this intent. Learn more: https://contentsignals.org/. Default: 'full'.",
				choices: ["reference", "full"],
				defaultDescription: '"full"',
			},
			"crawl-purposes": {
				type: "string",
				array: true,
				description:
					"List of crawl purposes to respect Content-Signal directives in robots.txt. Allowed values: 'search', 'ai-input', 'ai-train'. Learn more: https://contentsignals.org/. Default: ['search', 'ai-input', 'ai-train'].",
				defaultDescription: '["search","ai-input","ai-train"]',
			},
			formats: {
				type: "string",
				array: true,
				description: "Formats to return for every URL.",
			},
			"max-age": {
				type: "number",
				description:
					"Oldest cached result to accept, in seconds (0 to 604800). Default is 3600.",
				defaultDescription: "3600",
			},
			"options-action-timeout": {
				type: "number",
				description:
					"The maximum duration allowed for the browser action to complete after the page has loaded (such as taking screenshots, extracting content, or generating PDFs). If this time limit is exceeded, the action stops and returns a timeout error.",
			},
			"options-add-script-tag": {
				type: "string",
				description:
					'Adds a script element into the page with the desired URL or content. Provide as a JSON array of objects. Shape: [{"content"?: string, "id"?: string, "type"?: string, "url"?: string}]. ? marks optional keys.',
			},
			"options-add-style-tag": {
				type: "string",
				description:
					'Adds a `<link rel="stylesheet">` tag into the page with the desired URL or a `<style type="text/css">` tag with the content. Provide as a JSON array of objects. Shape: [{"content"?: string, "url"?: string}]. ? marks optional keys.',
			},
			"options-allow-request-pattern": {
				type: "string",
				array: true,
				description:
					"Only allow requests that match the provided regex patterns, eg. '/^.*\\.(css)'. Reject rules are applied first.",
			},
			"options-allow-resource-types": {
				type: "string",
				array: true,
				description:
					"Only allow requests that match the provided resource types, eg. 'image' or 'script'. Reject rules are applied first.",
			},
			"options-authenticate-password": {
				type: "string",
				description: "The options.authenticate.password field",
			},
			"options-authenticate-username": {
				type: "string",
				description: "The options.authenticate.username field",
			},
			"options-best-attempt": {
				type: "boolean",
				description:
					"Attempt to proceed when 'awaited' events fail or timeout.",
			},
			"options-cookies": {
				type: "string",
				description:
					'Check [options](https://pptr.dev/api/puppeteer.page.setcookie). Provide as a JSON array of objects. Shape: [{"name": string, "value": string, "domain"?: string, "expires"?: number, "httpOnly"?: boolean, ...more}]. ? marks optional keys.',
			},
			"options-elements": {
				type: "string",
				description:
					'CSS selectors to extract when `formats` includes `scrape`. Provide as a JSON array of objects. Shape: [{"selector": string}].',
			},
			"options-emulate-media-type": {
				type: "string",
				description: "The options.emulateMediaType field",
			},
			"options-goto-options-referer": {
				type: "string",
				description: "The options.gotoOptions.referer field",
			},
			"options-goto-options-referrer-policy": {
				type: "string",
				description: "The options.gotoOptions.referrerPolicy field",
			},
			"options-goto-options-timeout": {
				type: "number",
				description: "The options.gotoOptions.timeout field",
				defaultDescription: "30000",
			},
			"options-interesting-only": {
				type: "boolean",
				description: "The options.interestingOnly field",
			},
			"options-json-options-custom-ai": {
				type: "string",
				description:
					'Optional list of custom AI models to use for the request. The models will be tried in the order provided, and in case a model returns an error, the next one will be used as fallback. Provide as a JSON array of objects. Shape: [{"model": string, "authorization"?: string}]. ? marks optional keys.',
			},
			"options-json-options-prompt": {
				type: "string",
				description: "The options.jsonOptions.prompt field",
			},
			"options-json-options-response-format-json-schema": {
				type: "string",
				description:
					'Schema for the response format. More information here: https://developers.cloudflare.com/workers-ai/json-mode/. Provide as a JSON object. Shape: {"<key>": unknown}.',
			},
			"options-json-options-response-format-type": {
				type: "string",
				description: "The options.jsonOptions.response_format.type field",
			},
			"options-pdf-options-display-header-footer": {
				type: "boolean",
				description: "Whether to show the header and footer.",
				defaultDescription: "false",
			},
			"options-pdf-options-footer-template": {
				type: "string",
				description: "HTML template for the print footer.",
			},
			"options-pdf-options-format": {
				type: "string",
				description:
					"Paper format. Takes priority over width and height if set.",
				choices: [
					"letter",
					"legal",
					"tabloid",
					"ledger",
					"a0",
					"a1",
					"a2",
					"a3",
					"a4",
					"a5",
					"a6",
				],
				defaultDescription: '"letter"',
			},
			"options-pdf-options-header-template": {
				type: "string",
				description: "HTML template for the print header.",
			},
			"options-pdf-options-height": {
				type: "string",
				description:
					"Sets the height of paper. Can be a number or string with unit. Accepts a JSON scalar or plain string.",
			},
			"options-pdf-options-landscape": {
				type: "boolean",
				description: "Whether to print in landscape orientation.",
				defaultDescription: "false",
			},
			"options-pdf-options-margin-bottom": {
				type: "string",
				description:
					"The options.pdfOptions.margin.bottom field. Accepts a JSON scalar or plain string.",
			},
			"options-pdf-options-margin-left": {
				type: "string",
				description:
					"The options.pdfOptions.margin.left field. Accepts a JSON scalar or plain string.",
			},
			"options-pdf-options-margin-right": {
				type: "string",
				description:
					"The options.pdfOptions.margin.right field. Accepts a JSON scalar or plain string.",
			},
			"options-pdf-options-margin-top": {
				type: "string",
				description:
					"The options.pdfOptions.margin.top field. Accepts a JSON scalar or plain string.",
			},
			"options-pdf-options-omit-background": {
				type: "boolean",
				description:
					"Hides default white background and allows generating pdfs with transparency.",
				defaultDescription: "false",
			},
			"options-pdf-options-outline": {
				type: "boolean",
				description: "Generate document outline.",
				defaultDescription: "false",
			},
			"options-pdf-options-page-ranges": {
				type: "string",
				description: "Paper ranges to print, e.g. '1-5, 8, 11-13'.",
			},
			"options-pdf-options-prefer-csspage-size": {
				type: "boolean",
				description:
					"Give CSS @page size priority over other size declarations.",
				defaultDescription: "false",
			},
			"options-pdf-options-print-background": {
				type: "boolean",
				description: "Set to true to print background graphics.",
				defaultDescription: "false",
			},
			"options-pdf-options-scale": {
				type: "number",
				description:
					"Scales the rendering of the web page. Amount must be between 0.1 and 2.",
				defaultDescription: "1",
			},
			"options-pdf-options-tagged": {
				type: "boolean",
				description: "Generate tagged (accessible) PDF.",
				defaultDescription: "true",
			},
			"options-pdf-options-timeout": {
				type: "number",
				description: "Timeout in milliseconds.",
				defaultDescription: "30000",
			},
			"options-pdf-options-width": {
				type: "string",
				description:
					"Sets the width of paper. Can be a number or string with unit. Accepts a JSON scalar or plain string.",
			},
			"options-reject-request-pattern": {
				type: "string",
				array: true,
				description:
					"Block undesired requests that match the provided regex patterns, eg. '/^.*\\.(css)'.",
			},
			"options-reject-resource-types": {
				type: "string",
				array: true,
				description:
					"Block undesired requests that match the provided resource types, eg. 'image' or 'script'.",
			},
			"options-root": { type: "string", description: "The options.root field" },
			"options-screenshot-options-capture-beyond-viewport": {
				type: "boolean",
				description:
					"The options.screenshotOptions.captureBeyondViewport field",
			},
			"options-screenshot-options-clip-height": {
				type: "number",
				description: "The options.screenshotOptions.clip.height field",
			},
			"options-screenshot-options-clip-scale": {
				type: "number",
				description: "The options.screenshotOptions.clip.scale field",
			},
			"options-screenshot-options-clip-width": {
				type: "number",
				description: "The options.screenshotOptions.clip.width field",
			},
			"options-screenshot-options-clip-x": {
				type: "number",
				description: "The options.screenshotOptions.clip.x field",
			},
			"options-screenshot-options-clip-y": {
				type: "number",
				description: "The options.screenshotOptions.clip.y field",
			},
			"options-screenshot-options-from-surface": {
				type: "boolean",
				description: "The options.screenshotOptions.fromSurface field",
			},
			"options-screenshot-options-full-page": {
				type: "boolean",
				description: "The options.screenshotOptions.fullPage field",
			},
			"options-screenshot-options-omit-background": {
				type: "boolean",
				description: "The options.screenshotOptions.omitBackground field",
			},
			"options-screenshot-options-optimize-for-speed": {
				type: "boolean",
				description: "The options.screenshotOptions.optimizeForSpeed field",
			},
			"options-screenshot-options-quality": {
				type: "number",
				description: "The options.screenshotOptions.quality field",
			},
			"options-screenshot-options-type": {
				type: "string",
				description: "The options.screenshotOptions.type field",
				choices: ["png", "jpeg", "webp"],
				defaultDescription: '"png"',
			},
			"options-scroll-page": {
				type: "boolean",
				description: "The options.scrollPage field",
			},
			"options-selector": {
				type: "string",
				description: "The options.selector field",
			},
			"options-set-extra-httpheaders": {
				type: "string",
				description:
					'The options.setExtraHTTPHeaders field. Provide as a JSON object. Shape: {"<key>": string}.',
			},
			"options-set-java-script-enabled": {
				type: "boolean",
				description: "The options.setJavaScriptEnabled field",
			},
			"options-viewport-device-scale-factor": {
				type: "number",
				description: "The options.viewport.deviceScaleFactor field",
			},
			"options-viewport-has-touch": {
				type: "boolean",
				description: "The options.viewport.hasTouch field",
			},
			"options-viewport-height": {
				type: "number",
				description: "The options.viewport.height field",
			},
			"options-viewport-is-landscape": {
				type: "boolean",
				description: "The options.viewport.isLandscape field",
			},
			"options-viewport-is-mobile": {
				type: "boolean",
				description: "The options.viewport.isMobile field",
			},
			"options-viewport-width": {
				type: "number",
				description: "The options.viewport.width field",
			},
			"options-wait-for-selector-hidden": {
				type: "boolean",
				description: "The options.waitForSelector.hidden field",
			},
			"options-wait-for-selector-selector": {
				type: "string",
				description: "The options.waitForSelector.selector field",
			},
			"options-wait-for-selector-timeout": {
				type: "number",
				description: "The options.waitForSelector.timeout field",
			},
			"options-wait-for-selector-visible": {
				type: "boolean",
				description: "The options.waitForSelector.visible field",
			},
			"options-wait-for-timeout": {
				type: "number",
				description:
					"Waits for a specified timeout before continuing. Must be less than `actionTimeout`, which is 60000 ms when unset.",
			},
			urls: {
				type: "string",
				description:
					'List of URLs to process. Provide as a JSON array of objects. Shape: [{"url": string, "id"?: string, "maxAge"?: number, "options"?: {...}}]. ? marks optional keys.',
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
			body: {
				type: "string",
				description: "Raw JSON request body (bypasses individual flags)",
			},
		}
	)
		.coerce("max-age", finiteNumber("--max-age"))
		.coerce("options-action-timeout", finiteNumber("--options-action-timeout"))
		.coerce(
			"options-goto-options-timeout",
			finiteNumber("--options-goto-options-timeout")
		)
		.coerce(
			"options-pdf-options-scale",
			finiteNumber("--options-pdf-options-scale")
		)
		.coerce(
			"options-pdf-options-timeout",
			finiteNumber("--options-pdf-options-timeout")
		)
		.coerce(
			"options-screenshot-options-clip-height",
			finiteNumber("--options-screenshot-options-clip-height")
		)
		.coerce(
			"options-screenshot-options-clip-scale",
			finiteNumber("--options-screenshot-options-clip-scale")
		)
		.coerce(
			"options-screenshot-options-clip-width",
			finiteNumber("--options-screenshot-options-clip-width")
		)
		.coerce(
			"options-screenshot-options-clip-x",
			finiteNumber("--options-screenshot-options-clip-x")
		)
		.coerce(
			"options-screenshot-options-clip-y",
			finiteNumber("--options-screenshot-options-clip-y")
		)
		.coerce(
			"options-screenshot-options-quality",
			finiteNumber("--options-screenshot-options-quality")
		)
		.coerce(
			"options-viewport-device-scale-factor",
			finiteNumber("--options-viewport-device-scale-factor")
		)
		.coerce(
			"options-viewport-height",
			finiteNumber("--options-viewport-height")
		)
		.coerce("options-viewport-width", finiteNumber("--options-viewport-width"))
		.coerce(
			"options-wait-for-selector-timeout",
			finiteNumber("--options-wait-for-selector-timeout")
		)
		.coerce(
			"options-wait-for-timeout",
			finiteNumber("--options-wait-for-timeout")
		)
		.check((argv) => {
			const groupSet = [
				"options-authenticate-password",
				"options-authenticate-username",
			].some((k) => argv[k] !== undefined);
			if (!argv.body && groupSet) {
				const missing = [
					"options-authenticate-password",
					"options-authenticate-username",
				].filter((k) => argv[k] === undefined);
				if (missing.length > 0) {
					throw new Error(
						`${missing.map((m) => "--" + m).join(", ")} ${missing.length === 1 ? "is" : "are"} required when any --options-authenticate-* flag is set`
					);
				}
			}
			return true;
		})
		.check((argv) => {
			const groupSet = [
				"options-json-options-response-format-json-schema",
				"options-json-options-response-format-type",
			].some((k) => argv[k] !== undefined);
			if (!argv.body && groupSet) {
				const missing = ["options-json-options-response-format-type"].filter(
					(k) => argv[k] === undefined
				);
				if (missing.length > 0) {
					throw new Error(
						`${missing.map((m) => "--" + m).join(", ")} ${missing.length === 1 ? "is" : "are"} required when any --options-json-options-response-format-* flag is set`
					);
				}
			}
			return true;
		})
		.check((argv) => {
			const groupSet = [
				"options-screenshot-options-clip-height",
				"options-screenshot-options-clip-scale",
				"options-screenshot-options-clip-width",
				"options-screenshot-options-clip-x",
				"options-screenshot-options-clip-y",
			].some((k) => argv[k] !== undefined);
			if (!argv.body && groupSet) {
				const missing = [
					"options-screenshot-options-clip-height",
					"options-screenshot-options-clip-width",
					"options-screenshot-options-clip-x",
					"options-screenshot-options-clip-y",
				].filter((k) => argv[k] === undefined);
				if (missing.length > 0) {
					throw new Error(
						`${missing.map((m) => "--" + m).join(", ")} ${missing.length === 1 ? "is" : "are"} required when any --options-screenshot-options-clip-* flag is set`
					);
				}
			}
			return true;
		})
		.check((argv) => {
			const groupSet = [
				"options-viewport-device-scale-factor",
				"options-viewport-has-touch",
				"options-viewport-height",
				"options-viewport-is-landscape",
				"options-viewport-is-mobile",
				"options-viewport-width",
			].some((k) => argv[k] !== undefined);
			if (!argv.body && groupSet) {
				const missing = [
					"options-viewport-height",
					"options-viewport-width",
				].filter((k) => argv[k] === undefined);
				if (missing.length > 0) {
					throw new Error(
						`${missing.map((m) => "--" + m).join(", ")} ${missing.length === 1 ? "is" : "are"} required when any --options-viewport-* flag is set`
					);
				}
			}
			return true;
		})
		.check((argv) => {
			const groupSet = [
				"options-wait-for-selector-hidden",
				"options-wait-for-selector-selector",
				"options-wait-for-selector-timeout",
				"options-wait-for-selector-visible",
			].some((k) => argv[k] !== undefined);
			if (!argv.body && groupSet) {
				const missing = ["options-wait-for-selector-selector"].filter(
					(k) => argv[k] === undefined
				);
				if (missing.length > 0) {
					throw new Error(
						`${missing.map((m) => "--" + m).join(", ")} ${missing.length === 1 ? "is" : "are"} required when any --options-wait-for-selector-* flag is set`
					);
				}
			}
			return true;
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create",
	describe: "Run a batch job over a list of URLs.",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "browser-run batch create",
				classification: {
					safeFlags: [
						"browser",
						"content-use",
						"options-best-attempt",
						"options-interesting-only",
						"options-pdf-options-display-header-footer",
						"options-pdf-options-format",
						"options-pdf-options-landscape",
						"options-pdf-options-omit-background",
						"options-pdf-options-outline",
						"options-pdf-options-prefer-csspage-size",
						"options-pdf-options-print-background",
						"options-pdf-options-tagged",
						"options-screenshot-options-capture-beyond-viewport",
						"options-screenshot-options-from-surface",
						"options-screenshot-options-full-page",
						"options-screenshot-options-omit-background",
						"options-screenshot-options-optimize-for-speed",
						"options-screenshot-options-type",
						"options-scroll-page",
						"options-set-java-script-enabled",
						"options-viewport-has-touch",
						"options-viewport-is-landscape",
						"options-viewport-is-mobile",
						"options-wait-for-selector-hidden",
						"options-wait-for-selector-visible",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["formats"] === undefined) {
						throw new Error(
							"--formats is required (or pass --body with this field set)."
						);
					}
					if (argv["urls"] === undefined) {
						throw new Error(
							"--urls is required (or pass --body with this field set)."
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf browser-run batch create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/browser-run/batch`,
						pathParams: {},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody(
										{
											browser: argv["browser"],
											contentUse: argv["content-use"],
											crawlPurposes: argv["crawl-purposes"],
											formats: argv["formats"],
											maxAge: argv["max-age"],
											options: {
												actionTimeout: argv["options-action-timeout"],
												addScriptTag: parseObjectArray(
													argv["options-add-script-tag"],
													"options-add-script-tag"
												),
												addStyleTag: parseObjectArray(
													argv["options-add-style-tag"],
													"options-add-style-tag"
												),
												allowRequestPattern:
													argv["options-allow-request-pattern"],
												allowResourceTypes:
													argv["options-allow-resource-types"],
												authenticate: {
													password: argv["options-authenticate-password"],
													username: argv["options-authenticate-username"],
												},
												bestAttempt: argv["options-best-attempt"],
												cookies: parseObjectArray(
													argv["options-cookies"],
													"options-cookies"
												),
												elements: parseObjectArray(
													argv["options-elements"],
													"options-elements"
												),
												emulateMediaType: argv["options-emulate-media-type"],
												gotoOptions: {
													referer: argv["options-goto-options-referer"],
													referrerPolicy:
														argv["options-goto-options-referrer-policy"],
													timeout: argv["options-goto-options-timeout"],
												},
												interestingOnly: argv["options-interesting-only"],
												jsonOptions: {
													custom_ai: parseObjectArray(
														argv["options-json-options-custom-ai"],
														"options-json-options-custom-ai"
													),
													prompt: argv["options-json-options-prompt"],
													response_format: {
														json_schema: parseJsonMap(
															argv[
																"options-json-options-response-format-json-schema"
															],
															"options-json-options-response-format-json-schema"
														),
														type: argv[
															"options-json-options-response-format-type"
														],
													},
												},
												pdfOptions: {
													displayHeaderFooter:
														argv["options-pdf-options-display-header-footer"],
													footerTemplate:
														argv["options-pdf-options-footer-template"],
													format: argv["options-pdf-options-format"],
													headerTemplate:
														argv["options-pdf-options-header-template"],
													height: parseScalarValue(
														argv["options-pdf-options-height"],
														"options-pdf-options-height"
													),
													landscape: argv["options-pdf-options-landscape"],
													margin: {
														bottom: parseScalarValue(
															argv["options-pdf-options-margin-bottom"],
															"options-pdf-options-margin-bottom"
														),
														left: parseScalarValue(
															argv["options-pdf-options-margin-left"],
															"options-pdf-options-margin-left"
														),
														right: parseScalarValue(
															argv["options-pdf-options-margin-right"],
															"options-pdf-options-margin-right"
														),
														top: parseScalarValue(
															argv["options-pdf-options-margin-top"],
															"options-pdf-options-margin-top"
														),
													},
													omitBackground:
														argv["options-pdf-options-omit-background"],
													outline: argv["options-pdf-options-outline"],
													pageRanges: argv["options-pdf-options-page-ranges"],
													preferCSSPageSize:
														argv["options-pdf-options-prefer-csspage-size"],
													printBackground:
														argv["options-pdf-options-print-background"],
													scale: argv["options-pdf-options-scale"],
													tagged: argv["options-pdf-options-tagged"],
													timeout: argv["options-pdf-options-timeout"],
													width: parseScalarValue(
														argv["options-pdf-options-width"],
														"options-pdf-options-width"
													),
												},
												rejectRequestPattern:
													argv["options-reject-request-pattern"],
												rejectResourceTypes:
													argv["options-reject-resource-types"],
												root: argv["options-root"],
												screenshotOptions: {
													captureBeyondViewport:
														argv[
															"options-screenshot-options-capture-beyond-viewport"
														],
													clip: {
														height:
															argv["options-screenshot-options-clip-height"],
														scale:
															argv["options-screenshot-options-clip-scale"],
														width:
															argv["options-screenshot-options-clip-width"],
														x: argv["options-screenshot-options-clip-x"],
														y: argv["options-screenshot-options-clip-y"],
													},
													fromSurface:
														argv["options-screenshot-options-from-surface"],
													fullPage:
														argv["options-screenshot-options-full-page"],
													omitBackground:
														argv["options-screenshot-options-omit-background"],
													optimizeForSpeed:
														argv[
															"options-screenshot-options-optimize-for-speed"
														],
													quality: argv["options-screenshot-options-quality"],
													type: argv["options-screenshot-options-type"],
												},
												scrollPage: argv["options-scroll-page"],
												selector: argv["options-selector"],
												setExtraHTTPHeaders: parseJsonMap(
													argv["options-set-extra-httpheaders"],
													"options-set-extra-httpheaders"
												),
												setJavaScriptEnabled:
													argv["options-set-java-script-enabled"],
												viewport: {
													deviceScaleFactor:
														argv["options-viewport-device-scale-factor"],
													hasTouch: argv["options-viewport-has-touch"],
													height: argv["options-viewport-height"],
													isLandscape: argv["options-viewport-is-landscape"],
													isMobile: argv["options-viewport-is-mobile"],
													width: argv["options-viewport-width"],
												},
												waitForSelector: {
													hidden: argv["options-wait-for-selector-hidden"],
													selector: argv["options-wait-for-selector-selector"],
													timeout: argv["options-wait-for-selector-timeout"],
													visible: argv["options-wait-for-selector-visible"],
												},
												waitForTimeout: argv["options-wait-for-timeout"],
											},
											urls: parseObjectArray(argv["urls"], "urls"),
										},
										[
											[
												"options",
												"jsonOptions",
												"response_format",
												"json_schema",
											],
											["options", "setExtraHTTPHeaders"],
										]
									),
						sensitiveBodyPaths: [["options", "authenticate", "password"]],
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
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, { body: bodyData, account_id: accountId })
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody(
					{
						browser: argv["browser"],
						contentUse: argv["content-use"],
						crawlPurposes: argv["crawl-purposes"],
						formats: argv["formats"],
						maxAge: argv["max-age"],
						options: {
							actionTimeout: argv["options-action-timeout"],
							addScriptTag: parseObjectArray(
								argv["options-add-script-tag"],
								"options-add-script-tag"
							),
							addStyleTag: parseObjectArray(
								argv["options-add-style-tag"],
								"options-add-style-tag"
							),
							allowRequestPattern: argv["options-allow-request-pattern"],
							allowResourceTypes: argv["options-allow-resource-types"],
							authenticate: {
								password: argv["options-authenticate-password"],
								username: argv["options-authenticate-username"],
							},
							bestAttempt: argv["options-best-attempt"],
							cookies: parseObjectArray(
								argv["options-cookies"],
								"options-cookies"
							),
							elements: parseObjectArray(
								argv["options-elements"],
								"options-elements"
							),
							emulateMediaType: argv["options-emulate-media-type"],
							gotoOptions: {
								referer: argv["options-goto-options-referer"],
								referrerPolicy: argv["options-goto-options-referrer-policy"],
								timeout: argv["options-goto-options-timeout"],
							},
							interestingOnly: argv["options-interesting-only"],
							jsonOptions: {
								custom_ai: parseObjectArray(
									argv["options-json-options-custom-ai"],
									"options-json-options-custom-ai"
								),
								prompt: argv["options-json-options-prompt"],
								response_format: {
									json_schema: parseJsonMap(
										argv["options-json-options-response-format-json-schema"],
										"options-json-options-response-format-json-schema"
									),
									type: argv["options-json-options-response-format-type"],
								},
							},
							pdfOptions: {
								displayHeaderFooter:
									argv["options-pdf-options-display-header-footer"],
								footerTemplate: argv["options-pdf-options-footer-template"],
								format: argv["options-pdf-options-format"],
								headerTemplate: argv["options-pdf-options-header-template"],
								height: parseScalarValue(
									argv["options-pdf-options-height"],
									"options-pdf-options-height"
								),
								landscape: argv["options-pdf-options-landscape"],
								margin: {
									bottom: parseScalarValue(
										argv["options-pdf-options-margin-bottom"],
										"options-pdf-options-margin-bottom"
									),
									left: parseScalarValue(
										argv["options-pdf-options-margin-left"],
										"options-pdf-options-margin-left"
									),
									right: parseScalarValue(
										argv["options-pdf-options-margin-right"],
										"options-pdf-options-margin-right"
									),
									top: parseScalarValue(
										argv["options-pdf-options-margin-top"],
										"options-pdf-options-margin-top"
									),
								},
								omitBackground: argv["options-pdf-options-omit-background"],
								outline: argv["options-pdf-options-outline"],
								pageRanges: argv["options-pdf-options-page-ranges"],
								preferCSSPageSize:
									argv["options-pdf-options-prefer-csspage-size"],
								printBackground: argv["options-pdf-options-print-background"],
								scale: argv["options-pdf-options-scale"],
								tagged: argv["options-pdf-options-tagged"],
								timeout: argv["options-pdf-options-timeout"],
								width: parseScalarValue(
									argv["options-pdf-options-width"],
									"options-pdf-options-width"
								),
							},
							rejectRequestPattern: argv["options-reject-request-pattern"],
							rejectResourceTypes: argv["options-reject-resource-types"],
							root: argv["options-root"],
							screenshotOptions: {
								captureBeyondViewport:
									argv["options-screenshot-options-capture-beyond-viewport"],
								clip: {
									height: argv["options-screenshot-options-clip-height"],
									scale: argv["options-screenshot-options-clip-scale"],
									width: argv["options-screenshot-options-clip-width"],
									x: argv["options-screenshot-options-clip-x"],
									y: argv["options-screenshot-options-clip-y"],
								},
								fromSurface: argv["options-screenshot-options-from-surface"],
								fullPage: argv["options-screenshot-options-full-page"],
								omitBackground:
									argv["options-screenshot-options-omit-background"],
								optimizeForSpeed:
									argv["options-screenshot-options-optimize-for-speed"],
								quality: argv["options-screenshot-options-quality"],
								type: argv["options-screenshot-options-type"],
							},
							scrollPage: argv["options-scroll-page"],
							selector: argv["options-selector"],
							setExtraHTTPHeaders: parseJsonMap(
								argv["options-set-extra-httpheaders"],
								"options-set-extra-httpheaders"
							),
							setJavaScriptEnabled: argv["options-set-java-script-enabled"],
							viewport: {
								deviceScaleFactor: argv["options-viewport-device-scale-factor"],
								hasTouch: argv["options-viewport-has-touch"],
								height: argv["options-viewport-height"],
								isLandscape: argv["options-viewport-is-landscape"],
								isMobile: argv["options-viewport-is-mobile"],
								width: argv["options-viewport-width"],
							},
							waitForSelector: {
								hidden: argv["options-wait-for-selector-hidden"],
								selector: argv["options-wait-for-selector-selector"],
								timeout: argv["options-wait-for-selector-timeout"],
								visible: argv["options-wait-for-selector-visible"],
							},
							waitForTimeout: argv["options-wait-for-timeout"],
						},
						urls: parseObjectArray(argv["urls"], "urls"),
					},
					[
						["options", "jsonOptions", "response_format", "json_schema"],
						["options", "setExtraHTTPHeaders"],
					]
				);
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, { body: bodyData, account_id: accountId })
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
