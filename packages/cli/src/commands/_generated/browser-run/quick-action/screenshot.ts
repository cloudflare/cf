import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * screenshot command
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
	setNestedValue,
} from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { fetchRawBytes, writeRawOutput } from "#lib/raw-fetch.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 browser-run quick-action screenshot\n\nTakes a screenshot of a webpage from provided URL or HTML. Control page loading with `gotoOptions` and `waitFor*` options. Customize screenshots with `viewport`, `fullPage`, `clip` and others."
		),
		{
			"cache-ttl": {
				type: "number",
				description: "Cache TTL default is 5s. Set to 0 to disable.",
				defaultDescription: "5",
			},
			browser: {
				type: "string",
				description:
					"Rendering backend. Set to `kitesurf` to use Kitesurf (beta).",
				choices: ["kitesurf"],
			},
			"action-timeout": {
				type: "number",
				description:
					"The maximum duration allowed for the browser action to complete after the page has loaded (such as taking screenshots, extracting content, or generating PDFs). If this time limit is exceeded, the action stops and returns a timeout error.",
			},
			"add-script-tag": {
				type: "string",
				description:
					'Adds a script element into the page with the desired URL or content. Provide as a JSON array of objects. Shape: [{"content"?: string, "id"?: string, "type"?: string, "url"?: string}]. ? marks optional keys.',
			},
			"add-style-tag": {
				type: "string",
				description:
					'Adds a `<link rel="stylesheet">` tag into the page with the desired URL or a `<style type="text/css">` tag with the content. Provide as a JSON array of objects. Shape: [{"content"?: string, "url"?: string}]. ? marks optional keys.',
			},
			"allow-request-pattern": {
				type: "string",
				array: true,
				description:
					"Only allow requests that match the provided regex patterns, eg. '/^.*\\.(css)'. Reject rules are applied first.",
			},
			"allow-resource-types": {
				type: "string",
				array: true,
				description:
					"Only allow requests that match the provided resource types, eg. 'image' or 'script'. Reject rules are applied first.",
			},
			"authenticate-password": {
				type: "string",
				description: "The authenticate.password field",
			},
			"authenticate-username": {
				type: "string",
				description: "The authenticate.username field",
			},
			"best-attempt": {
				type: "boolean",
				description:
					"Attempt to proceed when 'awaited' events fail or timeout.",
			},
			cookies: {
				type: "string",
				description:
					'Check [options](https://pptr.dev/api/puppeteer.page.setcookie). Provide as a JSON array of objects. Shape: [{"name": string, "value": string, "domain"?: string, "expires"?: number, "httpOnly"?: boolean, ...more}]. ? marks optional keys.',
			},
			"emulate-media-type": {
				type: "string",
				description: "The emulateMediaType field",
			},
			"goto-options-referer": {
				type: "string",
				description: "The gotoOptions.referer field",
			},
			"goto-options-referrer-policy": {
				type: "string",
				description: "The gotoOptions.referrerPolicy field",
			},
			"goto-options-timeout": {
				type: "number",
				description: "The gotoOptions.timeout field",
				defaultDescription: "30000",
			},
			html: {
				type: "string",
				description:
					"Set the content of the page, eg: `<h1>Hello World!!</h1>`. Either `html` or `url` must be set. The whole request body must not exceed 32 MiB.",
			},
			"reject-request-pattern": {
				type: "string",
				array: true,
				description:
					"Block undesired requests that match the provided regex patterns, eg. '/^.*\\.(css)'.",
			},
			"reject-resource-types": {
				type: "string",
				array: true,
				description:
					"Block undesired requests that match the provided resource types, eg. 'image' or 'script'.",
			},
			"screenshot-options-capture-beyond-viewport": {
				type: "boolean",
				description: "The screenshotOptions.captureBeyondViewport field",
			},
			"screenshot-options-clip-height": {
				type: "number",
				description: "The screenshotOptions.clip.height field",
			},
			"screenshot-options-clip-scale": {
				type: "number",
				description: "The screenshotOptions.clip.scale field",
			},
			"screenshot-options-clip-width": {
				type: "number",
				description: "The screenshotOptions.clip.width field",
			},
			"screenshot-options-clip-x": {
				type: "number",
				description: "The screenshotOptions.clip.x field",
			},
			"screenshot-options-clip-y": {
				type: "number",
				description: "The screenshotOptions.clip.y field",
			},
			"screenshot-options-encoding": {
				type: "string",
				description: "The screenshotOptions.encoding field",
				choices: ["binary", "base64"],
				defaultDescription: '"binary"',
			},
			"screenshot-options-from-surface": {
				type: "boolean",
				description: "The screenshotOptions.fromSurface field",
			},
			"screenshot-options-full-page": {
				type: "boolean",
				description: "The screenshotOptions.fullPage field",
			},
			"screenshot-options-omit-background": {
				type: "boolean",
				description: "The screenshotOptions.omitBackground field",
			},
			"screenshot-options-optimize-for-speed": {
				type: "boolean",
				description: "The screenshotOptions.optimizeForSpeed field",
			},
			"screenshot-options-quality": {
				type: "number",
				description: "The screenshotOptions.quality field",
			},
			"screenshot-options-type": {
				type: "string",
				description: "The screenshotOptions.type field",
				choices: ["png", "jpeg", "webp"],
				defaultDescription: '"png"',
			},
			"scroll-page": { type: "boolean", description: "The scrollPage field" },
			selector: { type: "string", description: "The selector field" },
			"set-extra-httpheaders": {
				type: "string",
				description:
					'The setExtraHTTPHeaders field. Provide as a JSON object. Shape: {"<key>": string}.',
			},
			"set-java-script-enabled": {
				type: "boolean",
				description: "The setJavaScriptEnabled field",
			},
			url: {
				type: "string",
				description: "URL to navigate to, eg. `https://example.com`.",
			},
			"user-agent": {
				type: "string",
				description: "The userAgent field",
				defaultDescription:
					'"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36"',
			},
			"viewport-device-scale-factor": {
				type: "number",
				description: "The viewport.deviceScaleFactor field",
			},
			"viewport-has-touch": {
				type: "boolean",
				description: "The viewport.hasTouch field",
			},
			"viewport-height": {
				type: "number",
				description: "The viewport.height field",
			},
			"viewport-is-landscape": {
				type: "boolean",
				description: "The viewport.isLandscape field",
			},
			"viewport-is-mobile": {
				type: "boolean",
				description: "The viewport.isMobile field",
			},
			"viewport-width": {
				type: "number",
				description: "The viewport.width field",
			},
			"wait-for-selector-hidden": {
				type: "boolean",
				description: "The waitForSelector.hidden field",
			},
			"wait-for-selector-selector": {
				type: "string",
				description: "The waitForSelector.selector field",
			},
			"wait-for-selector-timeout": {
				type: "number",
				description: "The waitForSelector.timeout field",
			},
			"wait-for-selector-visible": {
				type: "boolean",
				description: "The waitForSelector.visible field",
			},
			"wait-for-timeout": {
				type: "number",
				description:
					"Waits for a specified timeout before continuing. Must be less than `actionTimeout`, which is 60000 ms when unset.",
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
			text: {
				type: "boolean",
				description:
					"Decode the response body as UTF-8 text instead of writing raw bytes",
				default: false,
			},
		}
	)
		.coerce("cache-ttl", finiteNumber("--cache-ttl"))
		.coerce("action-timeout", finiteNumber("--action-timeout"))
		.coerce("goto-options-timeout", finiteNumber("--goto-options-timeout"))
		.coerce(
			"screenshot-options-clip-height",
			finiteNumber("--screenshot-options-clip-height")
		)
		.coerce(
			"screenshot-options-clip-scale",
			finiteNumber("--screenshot-options-clip-scale")
		)
		.coerce(
			"screenshot-options-clip-width",
			finiteNumber("--screenshot-options-clip-width")
		)
		.coerce(
			"screenshot-options-clip-x",
			finiteNumber("--screenshot-options-clip-x")
		)
		.coerce(
			"screenshot-options-clip-y",
			finiteNumber("--screenshot-options-clip-y")
		)
		.coerce(
			"screenshot-options-quality",
			finiteNumber("--screenshot-options-quality")
		)
		.coerce(
			"viewport-device-scale-factor",
			finiteNumber("--viewport-device-scale-factor")
		)
		.coerce("viewport-height", finiteNumber("--viewport-height"))
		.coerce("viewport-width", finiteNumber("--viewport-width"))
		.coerce(
			"wait-for-selector-timeout",
			finiteNumber("--wait-for-selector-timeout")
		)
		.coerce("wait-for-timeout", finiteNumber("--wait-for-timeout"))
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
				"screenshot-options-clip-height",
				"screenshot-options-clip-scale",
				"screenshot-options-clip-width",
				"screenshot-options-clip-x",
				"screenshot-options-clip-y",
			].some((k) => argv[k] !== undefined);
			if (!argv.body && groupSet) {
				const missing = [
					"screenshot-options-clip-height",
					"screenshot-options-clip-width",
					"screenshot-options-clip-x",
					"screenshot-options-clip-y",
				].filter((k) => argv[k] === undefined);
				if (missing.length > 0) {
					throw new Error(
						`${missing.map((m) => "--" + m).join(", ")} ${missing.length === 1 ? "is" : "are"} required when any --screenshot-options-clip-* flag is set`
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
	command: "screenshot",
	describe: "Get screenshot.",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "browser-run quick-action screenshot",
				classification: {
					safeFlags: [
						"browser",
						"best-attempt",
						"screenshot-options-capture-beyond-viewport",
						"screenshot-options-encoding",
						"screenshot-options-from-surface",
						"screenshot-options-full-page",
						"screenshot-options-omit-background",
						"screenshot-options-optimize-for-speed",
						"screenshot-options-type",
						"scroll-page",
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
						command: "cf browser-run quick-action screenshot",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/browser-rendering/screenshot`,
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
											rejectRequestPattern: argv["reject-request-pattern"],
											rejectResourceTypes: argv["reject-resource-types"],
											screenshotOptions: {
												captureBeyondViewport:
													argv["screenshot-options-capture-beyond-viewport"],
												clip: {
													height: argv["screenshot-options-clip-height"],
													scale: argv["screenshot-options-clip-scale"],
													width: argv["screenshot-options-clip-width"],
													x: argv["screenshot-options-clip-x"],
													y: argv["screenshot-options-clip-y"],
												},
												encoding: argv["screenshot-options-encoding"],
												fromSurface: argv["screenshot-options-from-surface"],
												fullPage: argv["screenshot-options-full-page"],
												omitBackground:
													argv["screenshot-options-omit-background"],
												optimizeForSpeed:
													argv["screenshot-options-optimize-for-speed"],
												quality: argv["screenshot-options-quality"],
												type: argv["screenshot-options-type"],
											},
											scrollPage: argv["scroll-page"],
											selector: argv["selector"],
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
							`/accounts/${accountId}/browser-rendering/screenshot${qs ? "?" + qs : ""}`,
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
				if (argv["screenshot-options-capture-beyond-viewport"] !== undefined)
					setNestedValue(
						bodyData,
						["screenshotOptions", "captureBeyondViewport"],
						argv["screenshot-options-capture-beyond-viewport"]
					);
				if (argv["screenshot-options-clip-height"] !== undefined)
					setNestedValue(
						bodyData,
						["screenshotOptions", "clip", "height"],
						argv["screenshot-options-clip-height"]
					);
				if (argv["screenshot-options-clip-scale"] !== undefined)
					setNestedValue(
						bodyData,
						["screenshotOptions", "clip", "scale"],
						argv["screenshot-options-clip-scale"]
					);
				if (argv["screenshot-options-clip-width"] !== undefined)
					setNestedValue(
						bodyData,
						["screenshotOptions", "clip", "width"],
						argv["screenshot-options-clip-width"]
					);
				if (argv["screenshot-options-clip-x"] !== undefined)
					setNestedValue(
						bodyData,
						["screenshotOptions", "clip", "x"],
						argv["screenshot-options-clip-x"]
					);
				if (argv["screenshot-options-clip-y"] !== undefined)
					setNestedValue(
						bodyData,
						["screenshotOptions", "clip", "y"],
						argv["screenshot-options-clip-y"]
					);
				if (argv["screenshot-options-encoding"] !== undefined)
					setNestedValue(
						bodyData,
						["screenshotOptions", "encoding"],
						argv["screenshot-options-encoding"]
					);
				if (argv["screenshot-options-from-surface"] !== undefined)
					setNestedValue(
						bodyData,
						["screenshotOptions", "fromSurface"],
						argv["screenshot-options-from-surface"]
					);
				if (argv["screenshot-options-full-page"] !== undefined)
					setNestedValue(
						bodyData,
						["screenshotOptions", "fullPage"],
						argv["screenshot-options-full-page"]
					);
				if (argv["screenshot-options-omit-background"] !== undefined)
					setNestedValue(
						bodyData,
						["screenshotOptions", "omitBackground"],
						argv["screenshot-options-omit-background"]
					);
				if (argv["screenshot-options-optimize-for-speed"] !== undefined)
					setNestedValue(
						bodyData,
						["screenshotOptions", "optimizeForSpeed"],
						argv["screenshot-options-optimize-for-speed"]
					);
				if (argv["screenshot-options-quality"] !== undefined)
					setNestedValue(
						bodyData,
						["screenshotOptions", "quality"],
						argv["screenshot-options-quality"]
					);
				if (argv["screenshot-options-type"] !== undefined)
					setNestedValue(
						bodyData,
						["screenshotOptions", "type"],
						argv["screenshot-options-type"]
					);
				if (argv["scroll-page"] !== undefined)
					setNestedValue(bodyData, ["scrollPage"], argv["scroll-page"]);
				if (argv["selector"] !== undefined)
					setNestedValue(bodyData, ["selector"], argv["selector"]);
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
						`/accounts/${accountId}/browser-rendering/screenshot${qs ? "?" + qs : ""}`,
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
