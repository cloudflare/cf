import operation from "../../_operations/zaraz/config/update.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/zaraz.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getZoneId } from "#lib/auth.js";
import { compactBody, parseBody, parseJsonMap } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { finiteNumber } from "#lib/input-validation.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { promptForRequiredField } from "#lib/prompt.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage("$0 zaraz config update\n\nUpdates Zaraz configuration for a zone.")
		.option("analytics-default-purpose", {
			type: "string",
			description: "Consent purpose assigned to Monitoring.",
		})
		.option("analytics-enabled", {
			type: "boolean",
			description: "Whether Advanced Monitoring reports are enabled.",
		})
		.option("analytics-session-exp-time", {
			type: "number",
			description: "Session expiration time (seconds).",
		})
		.coerce(
			"analytics-session-exp-time",
			finiteNumber("--analytics-session-exp-time")
		)
		.option("consent-button-text-translations-accept-all", {
			type: "string",
			description:
				'Object where keys are language codes. Provide as a JSON object. Shape: {"<key>": string}.',
		})
		.option("consent-button-text-translations-confirm-my-choices", {
			type: "string",
			description:
				'Object where keys are language codes. Provide as a JSON object. Shape: {"<key>": string}.',
		})
		.option("consent-button-text-translations-reject-all", {
			type: "string",
			description:
				'Object where keys are language codes. Provide as a JSON object. Shape: {"<key>": string}.',
		})
		.option("consent-company-email", {
			type: "string",
			description: "The consent.companyEmail field",
		})
		.option("consent-company-name", {
			type: "string",
			description: "The consent.companyName field",
		})
		.option("consent-company-street-address", {
			type: "string",
			description: "The consent.companyStreetAddress field",
		})
		.option("consent-consent-modal-intro-html", {
			type: "string",
			description: "The consent.consentModalIntroHTML field",
		})
		.option("consent-consent-modal-intro-htmlwith-translations", {
			type: "string",
			description:
				'Object where keys are language codes. Provide as a JSON object. Shape: {"<key>": string}.',
		})
		.option("consent-cookie-name", {
			type: "string",
			description: "The consent.cookieName field",
		})
		.option("consent-custom-css", {
			type: "string",
			description: "The consent.customCSS field",
		})
		.option("consent-custom-intro-disclaimer-dismissed", {
			type: "boolean",
			description: "The consent.customIntroDisclaimerDismissed field",
		})
		.option("consent-default-language", {
			type: "string",
			description: "The consent.defaultLanguage field",
		})
		.option("consent-enabled", {
			type: "boolean",
			description: "The consent.enabled field",
		})
		.option("consent-hide-modal", {
			type: "boolean",
			description: "The consent.hideModal field",
		})
		.option("consent-purposes", {
			type: "string",
			description:
				'Object where keys are purpose alpha-numeric IDs. Provide as a JSON object. Shape: {"<key>": {...}}.',
		})
		.option("consent-purposes-with-translations", {
			type: "string",
			description:
				'Object where keys are purpose alpha-numeric IDs. Provide as a JSON object. Shape: {"<key>": {...}}.',
		})
		.option("consent-tcf-compliant", {
			type: "boolean",
			description: "The consent.tcfCompliant field",
		})
		.option("data-layer", {
			type: "boolean",
			description: "Data layer compatibility mode enabled.",
		})
		.option("debug-key", {
			type: "string",
			description: "The key for Zaraz debug mode.",
		})
		.option("history-change", {
			type: "boolean",
			description: "Single Page Application support enabled.",
		})
		.option("settings-auto-inject-script", {
			type: "boolean",
			description: "Automatic injection of Zaraz scripts enabled.",
		})
		.option("settings-bot-score-threshold", {
			type: "number",
			description: "Minimum bot score required to load Zaraz.",
		})
		.coerce(
			"settings-bot-score-threshold",
			finiteNumber("--settings-bot-score-threshold")
		)
		.option("settings-context-enricher-escaped-worker-name", {
			type: "string",
			description: "The settings.contextEnricher.escapedWorkerName field",
		})
		.option("settings-context-enricher-worker-tag", {
			type: "string",
			description: "The settings.contextEnricher.workerTag field",
		})
		.option("settings-cookie-domain", {
			type: "string",
			description:
				"The domain Zaraz will use for writing and reading its cookies.",
		})
		.option("settings-ecommerce", {
			type: "boolean",
			description: "Ecommerce API enabled.",
		})
		.option("settings-events-api-path", {
			type: "string",
			description: "Custom endpoint for server-side track events.",
		})
		.option("settings-hide-external-referer", {
			type: "boolean",
			description: "Hiding external referrer URL enabled.",
		})
		.option("settings-hide-ipaddress", {
			type: "boolean",
			description: "Trimming IP address enabled.",
		})
		.option("settings-hide-query-params", {
			type: "boolean",
			description: "Removing URL query params enabled.",
		})
		.option("settings-hide-user-agent", {
			type: "boolean",
			description: "Removing sensitive data from User Agent string enabled.",
		})
		.option("settings-init-path", {
			type: "string",
			description: "Custom endpoint for Zaraz init script.",
		})
		.option("settings-inject-iframes", {
			type: "boolean",
			description: "Injection of Zaraz scripts into iframes enabled.",
		})
		.option("settings-mc-root-path", {
			type: "string",
			description: "Custom path for Managed Components server functionalities.",
		})
		.option("settings-script-path", {
			type: "string",
			description: "Custom endpoint for Zaraz main script.",
		})
		.option("settings-track-path", {
			type: "string",
			description: "Custom endpoint for Zaraz tracking requests.",
		})
		.option("triggers", {
			type: "string",
			description:
				'Triggers set up under Zaraz configuration, where key is the trigger alpha-numeric ID and value is the trigger configuration. Provide as a JSON object. Shape: {"<key>": {...}}.',
		})
		.option("variables", {
			type: "string",
			description:
				'Variables set up under Zaraz configuration, where key is the variable alpha-numeric ID and value is the variable configuration. Values of variables of type secret are not included. Provide as a JSON object. Shape: {"<key>": {...}}.',
		})
		.option("zaraz-version", {
			type: "number",
			description: "Zaraz internal version of the config.",
		})
		.coerce("zaraz-version", finiteNumber("--zaraz-version"))
		.option("tools", {
			type: "string",
			description:
				'Tools set up under Zaraz configuration, where key is the alpha-numeric tool ID and value is the tool configuration object. Provide as a JSON object. Shape: {"<key>": {...}}.',
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		})
		.option("body", {
			type: "string",
			description: "Raw JSON request body (bypasses individual flags)",
		})
		.check((argv) => {
			const groupSet = [
				"consent-button-text-translations-accept-all",
				"consent-button-text-translations-confirm-my-choices",
				"consent-button-text-translations-reject-all",
			].some((k) => argv[k] !== undefined);
			if (!argv.body && groupSet) {
				const missing = [
					"consent-button-text-translations-accept-all",
					"consent-button-text-translations-confirm-my-choices",
					"consent-button-text-translations-reject-all",
				].filter((k) => argv[k] === undefined);
				if (missing.length > 0) {
					throw new Error(
						`${missing.map((m) => "--" + m).join(", ")} ${missing.length === 1 ? "is" : "are"} required when any --consent-button-text-translations-* flag is set`
					);
				}
			}
			return true;
		})
		.check((argv) => {
			const groupSet = [
				"consent-button-text-translations-accept-all",
				"consent-button-text-translations-confirm-my-choices",
				"consent-button-text-translations-reject-all",
				"consent-company-email",
				"consent-company-name",
				"consent-company-street-address",
				"consent-consent-modal-intro-html",
				"consent-consent-modal-intro-htmlwith-translations",
				"consent-cookie-name",
				"consent-custom-css",
				"consent-custom-intro-disclaimer-dismissed",
				"consent-default-language",
				"consent-enabled",
				"consent-hide-modal",
				"consent-purposes",
				"consent-purposes-with-translations",
				"consent-tcf-compliant",
			].some((k) => argv[k] !== undefined);
			if (!argv.body && groupSet) {
				const missing = ["consent-enabled"].filter(
					(k) => argv[k] === undefined
				);
				if (missing.length > 0) {
					throw new Error(
						`${missing.map((m) => "--" + m).join(", ")} ${missing.length === 1 ? "is" : "are"} required when any --consent-* flag is set`
					);
				}
			}
			return true;
		})
		.check((argv) => {
			const groupSet = [
				"settings-context-enricher-escaped-worker-name",
				"settings-context-enricher-worker-tag",
			].some((k) => argv[k] !== undefined);
			if (!argv.body && groupSet) {
				const missing = [
					"settings-context-enricher-escaped-worker-name",
					"settings-context-enricher-worker-tag",
				].filter((k) => argv[k] === undefined);
				if (missing.length > 0) {
					throw new Error(
						`${missing.map((m) => "--" + m).join(", ")} ${missing.length === 1 ? "is" : "are"} required when any --settings-context-enricher-* flag is set`
					);
				}
			}
			return true;
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "update",
	describe: "Update Zaraz configuration",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "zaraz config update",
				classification: {
					safeFlags: [
						"analytics-enabled",
						"consent-custom-intro-disclaimer-dismissed",
						"consent-enabled",
						"consent-hide-modal",
						"consent-tcf-compliant",
						"data-layer",
						"history-change",
						"settings-auto-inject-script",
						"settings-ecommerce",
						"settings-hide-external-referer",
						"settings-hide-ipaddress",
						"settings-hide-query-params",
						"settings-hide-user-agent",
						"settings-inject-iframes",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const resolveRequiredFields = async (): Promise<void> => {
					if (argv["data-layer"] === undefined) {
						throw new Error(
							"--data-layer is required (or pass --body with this field set)."
						);
					}
					if (argv["debug-key"] === undefined) {
						argv["debug-key"] = await promptForRequiredField(
							"debug-key",
							"The key for Zaraz debug mode."
						);
					}
					if (argv["settings-auto-inject-script"] === undefined) {
						throw new Error(
							"--settings-auto-inject-script is required (or pass --body with this field set)."
						);
					}
					if (argv["triggers"] === undefined) {
						throw new Error(
							"--triggers is required (or pass --body with this field set)."
						);
					}
					if (argv["variables"] === undefined) {
						throw new Error(
							"--variables is required (or pass --body with this field set)."
						);
					}
					if (argv["zaraz-version"] === undefined) {
						throw new Error(
							"--zaraz-version is required (or pass --body with this field set)."
						);
					}
				};
				if (argv.dryRun) {
					if (argv.body === undefined) {
						await resolveRequiredFields();
					}
					await formatDryRun({
						command: "cf zaraz config update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						url: `https://api.cloudflare.com/client/v4/zones/${argv.zone ?? argv.zoneId ?? "<zone>"}/settings/zaraz/config`,
						pathParams: {
							"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
						},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body, [
										{ path: ["triggers"], flag: "triggers" },
										{ path: ["variables"], flag: "variables" },
									])
								: compactBody(
										{
											analytics: {
												defaultPurpose: argv["analytics-default-purpose"],
												enabled: argv["analytics-enabled"],
												sessionExpTime: argv["analytics-session-exp-time"],
											},
											consent: {
												buttonTextTranslations: {
													accept_all: parseJsonMap(
														argv["consent-button-text-translations-accept-all"],
														"consent-button-text-translations-accept-all"
													),
													confirm_my_choices: parseJsonMap(
														argv[
															"consent-button-text-translations-confirm-my-choices"
														],
														"consent-button-text-translations-confirm-my-choices"
													),
													reject_all: parseJsonMap(
														argv["consent-button-text-translations-reject-all"],
														"consent-button-text-translations-reject-all"
													),
												},
												companyEmail: argv["consent-company-email"],
												companyName: argv["consent-company-name"],
												companyStreetAddress:
													argv["consent-company-street-address"],
												consentModalIntroHTML:
													argv["consent-consent-modal-intro-html"],
												consentModalIntroHTMLWithTranslations: parseJsonMap(
													argv[
														"consent-consent-modal-intro-htmlwith-translations"
													],
													"consent-consent-modal-intro-htmlwith-translations"
												),
												cookieName: argv["consent-cookie-name"],
												customCSS: argv["consent-custom-css"],
												customIntroDisclaimerDismissed:
													argv["consent-custom-intro-disclaimer-dismissed"],
												defaultLanguage: argv["consent-default-language"],
												enabled: argv["consent-enabled"],
												hideModal: argv["consent-hide-modal"],
												purposes: parseJsonMap(
													argv["consent-purposes"],
													"consent-purposes"
												),
												purposesWithTranslations: parseJsonMap(
													argv["consent-purposes-with-translations"],
													"consent-purposes-with-translations"
												),
												tcfCompliant: argv["consent-tcf-compliant"],
											},
											dataLayer: argv["data-layer"],
											debugKey: argv["debug-key"],
											historyChange: argv["history-change"],
											settings: {
												autoInjectScript: argv["settings-auto-inject-script"],
												botScoreThreshold: argv["settings-bot-score-threshold"],
												contextEnricher: {
													escapedWorkerName:
														argv[
															"settings-context-enricher-escaped-worker-name"
														],
													workerTag:
														argv["settings-context-enricher-worker-tag"],
												},
												cookieDomain: argv["settings-cookie-domain"],
												ecommerce: argv["settings-ecommerce"],
												eventsApiPath: argv["settings-events-api-path"],
												hideExternalReferer:
													argv["settings-hide-external-referer"],
												hideIPAddress: argv["settings-hide-ipaddress"],
												hideQueryParams: argv["settings-hide-query-params"],
												hideUserAgent: argv["settings-hide-user-agent"],
												initPath: argv["settings-init-path"],
												injectIframes: argv["settings-inject-iframes"],
												mcRootPath: argv["settings-mc-root-path"],
												scriptPath: argv["settings-script-path"],
												trackPath: argv["settings-track-path"],
											},
											triggers: parseJsonMap(
												argv["triggers"],
												"triggers",
												true
											),
											variables: parseJsonMap(
												argv["variables"],
												"variables",
												true
											),
											zarazVersion: argv["zaraz-version"],
											tools: parseJsonMap(argv["tools"], "tools"),
										},
										[
											["consent", "buttonTextTranslations", "accept_all"],
											[
												"consent",
												"buttonTextTranslations",
												"confirm_my_choices",
											],
											["consent", "buttonTextTranslations", "reject_all"],
											["consent", "consentModalIntroHTMLWithTranslations"],
											["consent", "purposes"],
											["consent", "purposesWithTranslations"],
											["triggers"],
											["variables"],
											["tools"],
										]
									),
					});
					return;
				}
				const parsedBody =
					argv.body !== undefined
						? parseBody(argv.body, [
								{ path: ["triggers"], flag: "triggers" },
								{ path: ["variables"], flag: "variables" },
							])
						: undefined;
				const client = await createCommandClient(argv);
				const zoneId = await getZoneId({ zone: argv.zone }, client, {
					quiet: argv.quiet,
				});
				argv.zoneId = zoneId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					const result = await withProgress(`Updating`, async () =>
						client.send(operation, { body: bodyData, zone_id: zoneId })
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}
				await resolveRequiredFields();

				// Assemble request body from individual flags
				const bodyData = compactBody(
					{
						analytics: {
							defaultPurpose: argv["analytics-default-purpose"],
							enabled: argv["analytics-enabled"],
							sessionExpTime: argv["analytics-session-exp-time"],
						},
						consent: {
							buttonTextTranslations: {
								accept_all: parseJsonMap(
									argv["consent-button-text-translations-accept-all"],
									"consent-button-text-translations-accept-all"
								),
								confirm_my_choices: parseJsonMap(
									argv["consent-button-text-translations-confirm-my-choices"],
									"consent-button-text-translations-confirm-my-choices"
								),
								reject_all: parseJsonMap(
									argv["consent-button-text-translations-reject-all"],
									"consent-button-text-translations-reject-all"
								),
							},
							companyEmail: argv["consent-company-email"],
							companyName: argv["consent-company-name"],
							companyStreetAddress: argv["consent-company-street-address"],
							consentModalIntroHTML: argv["consent-consent-modal-intro-html"],
							consentModalIntroHTMLWithTranslations: parseJsonMap(
								argv["consent-consent-modal-intro-htmlwith-translations"],
								"consent-consent-modal-intro-htmlwith-translations"
							),
							cookieName: argv["consent-cookie-name"],
							customCSS: argv["consent-custom-css"],
							customIntroDisclaimerDismissed:
								argv["consent-custom-intro-disclaimer-dismissed"],
							defaultLanguage: argv["consent-default-language"],
							enabled: argv["consent-enabled"],
							hideModal: argv["consent-hide-modal"],
							purposes: parseJsonMap(
								argv["consent-purposes"],
								"consent-purposes"
							),
							purposesWithTranslations: parseJsonMap(
								argv["consent-purposes-with-translations"],
								"consent-purposes-with-translations"
							),
							tcfCompliant: argv["consent-tcf-compliant"],
						},
						dataLayer: argv["data-layer"],
						debugKey: argv["debug-key"],
						historyChange: argv["history-change"],
						settings: {
							autoInjectScript: argv["settings-auto-inject-script"],
							botScoreThreshold: argv["settings-bot-score-threshold"],
							contextEnricher: {
								escapedWorkerName:
									argv["settings-context-enricher-escaped-worker-name"],
								workerTag: argv["settings-context-enricher-worker-tag"],
							},
							cookieDomain: argv["settings-cookie-domain"],
							ecommerce: argv["settings-ecommerce"],
							eventsApiPath: argv["settings-events-api-path"],
							hideExternalReferer: argv["settings-hide-external-referer"],
							hideIPAddress: argv["settings-hide-ipaddress"],
							hideQueryParams: argv["settings-hide-query-params"],
							hideUserAgent: argv["settings-hide-user-agent"],
							initPath: argv["settings-init-path"],
							injectIframes: argv["settings-inject-iframes"],
							mcRootPath: argv["settings-mc-root-path"],
							scriptPath: argv["settings-script-path"],
							trackPath: argv["settings-track-path"],
						},
						triggers: parseJsonMap(argv["triggers"], "triggers", true),
						variables: parseJsonMap(argv["variables"], "variables", true),
						zarazVersion: argv["zaraz-version"],
						tools: parseJsonMap(argv["tools"], "tools"),
					},
					[
						["consent", "buttonTextTranslations", "accept_all"],
						["consent", "buttonTextTranslations", "confirm_my_choices"],
						["consent", "buttonTextTranslations", "reject_all"],
						["consent", "consentModalIntroHTMLWithTranslations"],
						["consent", "purposes"],
						["consent", "purposesWithTranslations"],
						["triggers"],
						["variables"],
						["tools"],
					]
				);
				const result = await withProgress(`Updating`, async () =>
					client.send(operation, { body: bodyData, zone_id: zoneId })
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
