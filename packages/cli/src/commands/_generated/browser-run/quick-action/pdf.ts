import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * pdf command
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
	setNestedValue,
} from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { fetchRawBytes, writeRawOutput } from "#lib/raw-fetch.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 browser-run quick-action pdf\n\nFetches rendered PDF from provided URL or HTML. Check available options like `gotoOptions` and `waitFor*` to control page load behaviour."
		)
		.option("cache-ttl", {
			type: "number",
			description: "Cache TTL default is 5s. Set to 0 to disable.",
			defaultDescription: "5",
		})
		.coerce("cache-ttl", finiteNumber("--cache-ttl"))
		.option("browser", {
			type: "string",
			description:
				"Rendering backend. Set to `kitesurf` to use Kitesurf (beta).",
			choices: ["kitesurf"],
		})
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
		.option("cookies", {
			type: "string",
			description:
				'Check [options](https://pptr.dev/api/puppeteer.page.setcookie). Provide as a JSON array of objects. Shape: [{"name": string, "value": string, "domain"?: string, "expires"?: number, "httpOnly"?: boolean, ...more}]. ? marks optional keys.',
		})
		.option("emulate-media-type", {
			type: "string",
			description: "The emulateMediaType field",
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
			defaultDescription: "30000",
		})
		.coerce("goto-options-timeout", finiteNumber("--goto-options-timeout"))
		.option("html", {
			type: "string",
			description:
				"Set the content of the page, eg: `<h1>Hello World!!</h1>`. Either `html` or `url` must be set. The whole request body must not exceed 32 MiB.",
		})
		.option("pdf-options-display-header-footer", {
			type: "boolean",
			description: "Whether to show the header and footer.",
			defaultDescription: "false",
		})
		.option("pdf-options-footer-template", {
			type: "string",
			description: "HTML template for the print footer.",
		})
		.option("pdf-options-format", {
			type: "string",
			description: "Paper format. Takes priority over width and height if set.",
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
		})
		.option("pdf-options-header-template", {
			type: "string",
			description: "HTML template for the print header.",
		})
		.option("pdf-options-height", {
			type: "string",
			description:
				"Sets the height of paper. Can be a number or string with unit. Accepts a JSON scalar or plain string.",
		})
		.option("pdf-options-landscape", {
			type: "boolean",
			description: "Whether to print in landscape orientation.",
			defaultDescription: "false",
		})
		.option("pdf-options-margin-bottom", {
			type: "string",
			description:
				"The pdfOptions.margin.bottom field. Accepts a JSON scalar or plain string.",
		})
		.option("pdf-options-margin-left", {
			type: "string",
			description:
				"The pdfOptions.margin.left field. Accepts a JSON scalar or plain string.",
		})
		.option("pdf-options-margin-right", {
			type: "string",
			description:
				"The pdfOptions.margin.right field. Accepts a JSON scalar or plain string.",
		})
		.option("pdf-options-margin-top", {
			type: "string",
			description:
				"The pdfOptions.margin.top field. Accepts a JSON scalar or plain string.",
		})
		.option("pdf-options-omit-background", {
			type: "boolean",
			description:
				"Hides default white background and allows generating pdfs with transparency.",
			defaultDescription: "false",
		})
		.option("pdf-options-outline", {
			type: "boolean",
			description: "Generate document outline.",
			defaultDescription: "false",
		})
		.option("pdf-options-page-ranges", {
			type: "string",
			description: "Paper ranges to print, e.g. '1-5, 8, 11-13'.",
		})
		.option("pdf-options-prefer-csspage-size", {
			type: "boolean",
			description: "Give CSS @page size priority over other size declarations.",
			defaultDescription: "false",
		})
		.option("pdf-options-print-background", {
			type: "boolean",
			description: "Set to true to print background graphics.",
			defaultDescription: "false",
		})
		.option("pdf-options-scale", {
			type: "number",
			description:
				"Scales the rendering of the web page. Amount must be between 0.1 and 2.",
			defaultDescription: "1",
		})
		.coerce("pdf-options-scale", finiteNumber("--pdf-options-scale"))
		.option("pdf-options-tagged", {
			type: "boolean",
			description: "Generate tagged (accessible) PDF.",
			defaultDescription: "true",
		})
		.option("pdf-options-timeout", {
			type: "number",
			description: "Timeout in milliseconds.",
			defaultDescription: "30000",
		})
		.coerce("pdf-options-timeout", finiteNumber("--pdf-options-timeout"))
		.option("pdf-options-width", {
			type: "string",
			description:
				"Sets the width of paper. Can be a number or string with unit. Accepts a JSON scalar or plain string.",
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
		.option("set-extra-httpheaders", {
			type: "string",
			description:
				'The setExtraHTTPHeaders field. Provide as a JSON object. Shape: {"<key>": string}.',
		})
		.option("set-java-script-enabled", {
			type: "boolean",
			description: "The setJavaScriptEnabled field",
		})
		.option("url", {
			type: "string",
			description: "URL to navigate to, eg. `https://example.com`.",
		})
		.option("user-agent", {
			type: "string",
			description: "The userAgent field",
			defaultDescription:
				'"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36"',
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
		})
		.option("text", {
			type: "boolean",
			description:
				"Decode the response body as UTF-8 text instead of writing raw bytes",
			default: false,
		})
		.check((argv) => {
			const groupSet = ["authenticate-password", "authenticate-username"].some(
				(k) => argv[k] !== undefined
			);
			if (!argv.body && groupSet) {
				const missing = [
					"authenticate-password",
					"authenticate-username",
				].filter((k) => argv[k] === undefined);
				if (missing.length > 0) {
					throw new Error(
						`${missing.map((m) => "--" + m).join(", ")} ${missing.length === 1 ? "is" : "are"} required when any --authenticate-* flag is set`
					);
				}
			}
			return true;
		})
		.check((argv) => {
			const groupSet = [
				"viewport-device-scale-factor",
				"viewport-has-touch",
				"viewport-height",
				"viewport-is-landscape",
				"viewport-is-mobile",
				"viewport-width",
			].some((k) => argv[k] !== undefined);
			if (!argv.body && groupSet) {
				const missing = ["viewport-height", "viewport-width"].filter(
					(k) => argv[k] === undefined
				);
				if (missing.length > 0) {
					throw new Error(
						`${missing.map((m) => "--" + m).join(", ")} ${missing.length === 1 ? "is" : "are"} required when any --viewport-* flag is set`
					);
				}
			}
			return true;
		})
		.check((argv) => {
			const groupSet = [
				"wait-for-selector-hidden",
				"wait-for-selector-selector",
				"wait-for-selector-timeout",
				"wait-for-selector-visible",
			].some((k) => argv[k] !== undefined);
			if (!argv.body && groupSet) {
				const missing = ["wait-for-selector-selector"].filter(
					(k) => argv[k] === undefined
				);
				if (missing.length > 0) {
					throw new Error(
						`${missing.map((m) => "--" + m).join(", ")} ${missing.length === 1 ? "is" : "are"} required when any --wait-for-selector-* flag is set`
					);
				}
			}
			return true;
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "pdf",
	describe: "Get PDF.",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "browser-run quick-action pdf",
				classification: {
					safeFlags: [
						"browser",
						"best-attempt",
						"pdf-options-display-header-footer",
						"pdf-options-format",
						"pdf-options-landscape",
						"pdf-options-omit-background",
						"pdf-options-outline",
						"pdf-options-prefer-csspage-size",
						"pdf-options-print-background",
						"pdf-options-tagged",
						"set-java-script-enabled",
						"viewport-has-touch",
						"viewport-is-landscape",
						"viewport-is-mobile",
						"wait-for-selector-hidden",
						"wait-for-selector-visible",
						"dry-run",
						"text",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					cacheTTL: argv["cache-ttl"],
					browser: argv["browser"],
				};
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf browser-run quick-action pdf",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/browser-rendering/pdf`,
						pathParams: {},
						query: queryParams,
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody(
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
											cookies: parseObjectArray(argv["cookies"], "cookies"),
											emulateMediaType: argv["emulate-media-type"],
											gotoOptions: {
												referer: argv["goto-options-referer"],
												referrerPolicy: argv["goto-options-referrer-policy"],
												timeout: argv["goto-options-timeout"],
											},
											html: argv["html"],
											pdfOptions: {
												displayHeaderFooter:
													argv["pdf-options-display-header-footer"],
												footerTemplate: argv["pdf-options-footer-template"],
												format: argv["pdf-options-format"],
												headerTemplate: argv["pdf-options-header-template"],
												height: parseScalarValue(
													argv["pdf-options-height"],
													"pdf-options-height"
												),
												landscape: argv["pdf-options-landscape"],
												margin: {
													bottom: parseScalarValue(
														argv["pdf-options-margin-bottom"],
														"pdf-options-margin-bottom"
													),
													left: parseScalarValue(
														argv["pdf-options-margin-left"],
														"pdf-options-margin-left"
													),
													right: parseScalarValue(
														argv["pdf-options-margin-right"],
														"pdf-options-margin-right"
													),
													top: parseScalarValue(
														argv["pdf-options-margin-top"],
														"pdf-options-margin-top"
													),
												},
												omitBackground: argv["pdf-options-omit-background"],
												outline: argv["pdf-options-outline"],
												pageRanges: argv["pdf-options-page-ranges"],
												preferCSSPageSize:
													argv["pdf-options-prefer-csspage-size"],
												printBackground: argv["pdf-options-print-background"],
												scale: argv["pdf-options-scale"],
												tagged: argv["pdf-options-tagged"],
												timeout: argv["pdf-options-timeout"],
												width: parseScalarValue(
													argv["pdf-options-width"],
													"pdf-options-width"
												),
											},
											rejectRequestPattern: argv["reject-request-pattern"],
											rejectResourceTypes: argv["reject-resource-types"],
											setExtraHTTPHeaders: parseJsonMap(
												argv["set-extra-httpheaders"],
												"set-extra-httpheaders"
											),
											setJavaScriptEnabled: argv["set-java-script-enabled"],
											url: argv["url"],
											userAgent: argv["user-agent"],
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
										[["setExtraHTTPHeaders"]]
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
					const __cfRawBytes = await withProgress(`Creating`, async () =>
						fetchRawBytes(
							`/accounts/${accountId}/browser-rendering/pdf${qs ? "?" + qs : ""}`,
							{
								method: "POST",
								local: argv.local === true,
								persistTo: argv.persistTo as string | undefined,
								body: JSON.stringify(bodyData),
								contentType: "application/json",
							}
						)
					);
					writeRawOutput(
						argv.text === true ? __cfRawBytes.toString("utf-8") : __cfRawBytes
					);
					return;
				}

				// Assemble request body from individual flags
				const bodyData: Record<string, unknown> = {};
				if (argv["action-timeout"] !== undefined)
					setNestedValue(bodyData, ["actionTimeout"], argv["action-timeout"]);
				if (argv["add-script-tag"] !== undefined)
					setNestedValue(
						bodyData,
						["addScriptTag"],
						parseObjectArray(argv["add-script-tag"], "add-script-tag")
					);
				if (argv["add-style-tag"] !== undefined)
					setNestedValue(
						bodyData,
						["addStyleTag"],
						parseObjectArray(argv["add-style-tag"], "add-style-tag")
					);
				if (argv["allow-request-pattern"] !== undefined)
					setNestedValue(
						bodyData,
						["allowRequestPattern"],
						argv["allow-request-pattern"]
					);
				if (argv["allow-resource-types"] !== undefined)
					setNestedValue(
						bodyData,
						["allowResourceTypes"],
						argv["allow-resource-types"]
					);
				if (argv["authenticate-password"] !== undefined)
					setNestedValue(
						bodyData,
						["authenticate", "password"],
						argv["authenticate-password"]
					);
				if (argv["authenticate-username"] !== undefined)
					setNestedValue(
						bodyData,
						["authenticate", "username"],
						argv["authenticate-username"]
					);
				if (argv["best-attempt"] !== undefined)
					setNestedValue(bodyData, ["bestAttempt"], argv["best-attempt"]);
				if (argv["cookies"] !== undefined)
					setNestedValue(
						bodyData,
						["cookies"],
						parseObjectArray(argv["cookies"], "cookies")
					);
				if (argv["emulate-media-type"] !== undefined)
					setNestedValue(
						bodyData,
						["emulateMediaType"],
						argv["emulate-media-type"]
					);
				if (argv["goto-options-referer"] !== undefined)
					setNestedValue(
						bodyData,
						["gotoOptions", "referer"],
						argv["goto-options-referer"]
					);
				if (argv["goto-options-referrer-policy"] !== undefined)
					setNestedValue(
						bodyData,
						["gotoOptions", "referrerPolicy"],
						argv["goto-options-referrer-policy"]
					);
				if (argv["goto-options-timeout"] !== undefined)
					setNestedValue(
						bodyData,
						["gotoOptions", "timeout"],
						argv["goto-options-timeout"]
					);
				if (argv["html"] !== undefined)
					setNestedValue(bodyData, ["html"], argv["html"]);
				if (argv["pdf-options-display-header-footer"] !== undefined)
					setNestedValue(
						bodyData,
						["pdfOptions", "displayHeaderFooter"],
						argv["pdf-options-display-header-footer"]
					);
				if (argv["pdf-options-footer-template"] !== undefined)
					setNestedValue(
						bodyData,
						["pdfOptions", "footerTemplate"],
						argv["pdf-options-footer-template"]
					);
				if (argv["pdf-options-format"] !== undefined)
					setNestedValue(
						bodyData,
						["pdfOptions", "format"],
						argv["pdf-options-format"]
					);
				if (argv["pdf-options-header-template"] !== undefined)
					setNestedValue(
						bodyData,
						["pdfOptions", "headerTemplate"],
						argv["pdf-options-header-template"]
					);
				if (argv["pdf-options-height"] !== undefined)
					setNestedValue(
						bodyData,
						["pdfOptions", "height"],
						parseScalarValue(argv["pdf-options-height"], "pdf-options-height")
					);
				if (argv["pdf-options-landscape"] !== undefined)
					setNestedValue(
						bodyData,
						["pdfOptions", "landscape"],
						argv["pdf-options-landscape"]
					);
				if (argv["pdf-options-margin-bottom"] !== undefined)
					setNestedValue(
						bodyData,
						["pdfOptions", "margin", "bottom"],
						parseScalarValue(
							argv["pdf-options-margin-bottom"],
							"pdf-options-margin-bottom"
						)
					);
				if (argv["pdf-options-margin-left"] !== undefined)
					setNestedValue(
						bodyData,
						["pdfOptions", "margin", "left"],
						parseScalarValue(
							argv["pdf-options-margin-left"],
							"pdf-options-margin-left"
						)
					);
				if (argv["pdf-options-margin-right"] !== undefined)
					setNestedValue(
						bodyData,
						["pdfOptions", "margin", "right"],
						parseScalarValue(
							argv["pdf-options-margin-right"],
							"pdf-options-margin-right"
						)
					);
				if (argv["pdf-options-margin-top"] !== undefined)
					setNestedValue(
						bodyData,
						["pdfOptions", "margin", "top"],
						parseScalarValue(
							argv["pdf-options-margin-top"],
							"pdf-options-margin-top"
						)
					);
				if (argv["pdf-options-omit-background"] !== undefined)
					setNestedValue(
						bodyData,
						["pdfOptions", "omitBackground"],
						argv["pdf-options-omit-background"]
					);
				if (argv["pdf-options-outline"] !== undefined)
					setNestedValue(
						bodyData,
						["pdfOptions", "outline"],
						argv["pdf-options-outline"]
					);
				if (argv["pdf-options-page-ranges"] !== undefined)
					setNestedValue(
						bodyData,
						["pdfOptions", "pageRanges"],
						argv["pdf-options-page-ranges"]
					);
				if (argv["pdf-options-prefer-csspage-size"] !== undefined)
					setNestedValue(
						bodyData,
						["pdfOptions", "preferCSSPageSize"],
						argv["pdf-options-prefer-csspage-size"]
					);
				if (argv["pdf-options-print-background"] !== undefined)
					setNestedValue(
						bodyData,
						["pdfOptions", "printBackground"],
						argv["pdf-options-print-background"]
					);
				if (argv["pdf-options-scale"] !== undefined)
					setNestedValue(
						bodyData,
						["pdfOptions", "scale"],
						argv["pdf-options-scale"]
					);
				if (argv["pdf-options-tagged"] !== undefined)
					setNestedValue(
						bodyData,
						["pdfOptions", "tagged"],
						argv["pdf-options-tagged"]
					);
				if (argv["pdf-options-timeout"] !== undefined)
					setNestedValue(
						bodyData,
						["pdfOptions", "timeout"],
						argv["pdf-options-timeout"]
					);
				if (argv["pdf-options-width"] !== undefined)
					setNestedValue(
						bodyData,
						["pdfOptions", "width"],
						parseScalarValue(argv["pdf-options-width"], "pdf-options-width")
					);
				if (argv["reject-request-pattern"] !== undefined)
					setNestedValue(
						bodyData,
						["rejectRequestPattern"],
						argv["reject-request-pattern"]
					);
				if (argv["reject-resource-types"] !== undefined)
					setNestedValue(
						bodyData,
						["rejectResourceTypes"],
						argv["reject-resource-types"]
					);
				if (argv["set-extra-httpheaders"] !== undefined)
					setNestedValue(
						bodyData,
						["setExtraHTTPHeaders"],
						parseJsonMap(argv["set-extra-httpheaders"], "set-extra-httpheaders")
					);
				if (argv["set-java-script-enabled"] !== undefined)
					setNestedValue(
						bodyData,
						["setJavaScriptEnabled"],
						argv["set-java-script-enabled"]
					);
				if (argv["url"] !== undefined)
					setNestedValue(bodyData, ["url"], argv["url"]);
				if (argv["user-agent"] !== undefined)
					setNestedValue(bodyData, ["userAgent"], argv["user-agent"]);
				if (argv["viewport-device-scale-factor"] !== undefined)
					setNestedValue(
						bodyData,
						["viewport", "deviceScaleFactor"],
						argv["viewport-device-scale-factor"]
					);
				if (argv["viewport-has-touch"] !== undefined)
					setNestedValue(
						bodyData,
						["viewport", "hasTouch"],
						argv["viewport-has-touch"]
					);
				if (argv["viewport-height"] !== undefined)
					setNestedValue(
						bodyData,
						["viewport", "height"],
						argv["viewport-height"]
					);
				if (argv["viewport-is-landscape"] !== undefined)
					setNestedValue(
						bodyData,
						["viewport", "isLandscape"],
						argv["viewport-is-landscape"]
					);
				if (argv["viewport-is-mobile"] !== undefined)
					setNestedValue(
						bodyData,
						["viewport", "isMobile"],
						argv["viewport-is-mobile"]
					);
				if (argv["viewport-width"] !== undefined)
					setNestedValue(
						bodyData,
						["viewport", "width"],
						argv["viewport-width"]
					);
				if (argv["wait-for-selector-hidden"] !== undefined)
					setNestedValue(
						bodyData,
						["waitForSelector", "hidden"],
						argv["wait-for-selector-hidden"]
					);
				if (argv["wait-for-selector-selector"] !== undefined)
					setNestedValue(
						bodyData,
						["waitForSelector", "selector"],
						argv["wait-for-selector-selector"]
					);
				if (argv["wait-for-selector-timeout"] !== undefined)
					setNestedValue(
						bodyData,
						["waitForSelector", "timeout"],
						argv["wait-for-selector-timeout"]
					);
				if (argv["wait-for-selector-visible"] !== undefined)
					setNestedValue(
						bodyData,
						["waitForSelector", "visible"],
						argv["wait-for-selector-visible"]
					);
				if (argv["wait-for-timeout"] !== undefined)
					setNestedValue(
						bodyData,
						["waitForTimeout"],
						argv["wait-for-timeout"]
					);
				const qs = new URLSearchParams(
					Object.entries(queryParams)
						.filter(([, v]) => v !== undefined)
						.map(([k, v]) => [k, String(v)])
				).toString();
				const __cfRawBytes = await withProgress(`Creating`, async () =>
					fetchRawBytes(
						`/accounts/${accountId}/browser-rendering/pdf${qs ? "?" + qs : ""}`,
						{
							method: "POST",
							local: argv.local === true,
							persistTo: argv.persistTo as string | undefined,
							body: Object.keys(bodyData).length > 0 ? bodyData : undefined,
						}
					)
				);
				writeRawOutput(
					argv.text === true ? __cfRawBytes.toString("utf-8") : __cfRawBytes
				);
				return;
			}
		),
};

export default command;
