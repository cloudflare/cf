import operation from "../../_operations/radar/ct/timeseries-groups.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * timeseries-groups command
 * @generated from apis/overlays/radar.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient } from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs
			.usage(
				"$0 radar ct timeseries-groups <dimension>\n\nRetrieves the distribution of certificates grouped by the specified dimension over time."
			)
			.positional("dimension", {
				type: "string",
				description:
					"Specifies the certificate attribute by which to group the results.",
				demandOption: true,
			}),
		{
			"agg-interval": {
				type: "string",
				description:
					"Aggregation interval of the results (e.g., in 15 minutes or 1 hour intervals). Refer to [Aggregation intervals](https://developers.cloudflare.com/radar/concepts/aggregation-intervals/). When omitted, the interval is auto-selected from the requested date range; finer intervals are only available for shorter ranges. If the requested interval is too granular for the date range, the request is rejected.",
				choices: ["15m", "1h", "1d", "1w"],
			},
			name: {
				type: "string",
				array: true,
				description: "Array of names used to label the series in the response.",
			},
			"date-range": {
				type: "string",
				array: true,
				description:
					"Filters results by relative date range ending at the current time, with each value producing a separate series. Use `<n>d` for days (up to `364d`) or `<n>w` for weeks (up to `52w`). Append `control` to request the equivalent previous period for comparison: the comparison window is shifted back by the current window's length rounded up to a whole number of weeks, so it keeps the same weekday alignment and does not overlap the current window (e.g. `7dcontrol` covers days -14 to -7, `10dcontrol` covers days -24 to -14). For example, pass `7d` and `7dcontrol` to compare this week with the previous week. All series must resolve to the same duration as the main series; relative ranges (including `control`) satisfy this automatically. Use this parameter or set specific start and end dates (`dateStart` and `dateEnd` parameters).",
			},
			"date-start": {
				type: "string",
				array: true,
				description:
					"Start of the date range. Alternative to `dateRange`; provide together with `dateEnd`. When requesting comparison series, every series must resolve to the same duration as the main series. Each `dateStart`/`dateEnd` is floored to the nearest 15 minutes before evaluation, so windows whose durations match only before alignment may be rejected.",
			},
			"date-end": {
				type: "string",
				array: true,
				description:
					"End of the date range (inclusive). Alternative to `dateRange`; provide together with `dateStart`. When requesting comparison series, every series must resolve to the same duration as the main series. Each `dateStart`/`dateEnd` is floored to the nearest 15 minutes before evaluation, so windows whose durations match only before alignment may be rejected.",
			},
			"limit-per-group": {
				type: "number",
				description:
					'Limits the number of objects per group to the top items within the specified time range. When item count exceeds the limit, extra items appear grouped under an "other" category. Only supported on high-cardinality dimensions; otherwise the request is rejected. Minimum value is 2.',
			},
			ca: {
				type: "string",
				array: true,
				description: "Filters results by certificate authority.",
			},
			"ca-owner": {
				type: "string",
				array: true,
				description: "Filters results by certificate authority owner.",
			},
			duration: {
				type: "string",
				array: true,
				description: "Filters results by certificate duration.",
				choices: [
					"LTE_3D",
					"GT_3D_LTE_7D",
					"GT_7D_LTE_10D",
					"GT_10D_LTE_47D",
					"GT_47D_LTE_100D",
					"GT_100D_LTE_200D",
					"GT_200D",
				],
			},
			"entry-type": {
				type: "string",
				array: true,
				description:
					"Filters results by entry type (certificate vs. pre-certificate). Incompatible with the `tld` filter/dimension.",
				choices: ["PRECERTIFICATE", "CERTIFICATE"],
			},
			"expiration-status": {
				type: "string",
				array: true,
				description:
					"Filters results by expiration status (expired vs. valid).",
				choices: ["EXPIRED", "VALID"],
			},
			"has-ips": {
				type: "string",
				array: true,
				description:
					"Filters results based on whether the certificates are bound to specific IP addresses.",
			},
			"has-wildcards": {
				type: "string",
				array: true,
				description:
					"Filters results based on whether the certificates contain wildcard domains.",
			},
			log: {
				type: "string",
				array: true,
				description:
					"Filters results by certificate log. Incompatible with the `tld` filter/dimension.",
			},
			"log-api": {
				type: "string",
				array: true,
				description:
					"Filters results by certificate log API (RFC6962 vs. static). Incompatible with the `tld` filter/dimension.",
				choices: ["RFC6962", "STATIC"],
			},
			"log-operator": {
				type: "string",
				array: true,
				description:
					"Filters results by certificate log operator. Incompatible with the `tld` filter/dimension.",
			},
			"public-key-algorithm": {
				type: "string",
				array: true,
				description: "Filters results by public key algorithm.",
				choices: ["DSA", "ECDSA", "RSA"],
			},
			"signature-algorithm": {
				type: "string",
				array: true,
				description: "Filters results by signature algorithm.",
				choices: [
					"DSA_SHA_1",
					"DSA_SHA_256",
					"ECDSA_SHA_1",
					"ECDSA_SHA_256",
					"ECDSA_SHA_384",
					"ECDSA_SHA_512",
					"PSS_SHA_256",
					"PSS_SHA_384",
					"PSS_SHA_512",
					"RSA_MD2",
					"RSA_MD5",
					"RSA_SHA_1",
					"RSA_SHA_256",
					"RSA_SHA_384",
					"RSA_SHA_512",
				],
			},
			"validation-level": {
				type: "string",
				array: true,
				description: "Filters results by validation level.",
				choices: ["DOMAIN", "ORGANIZATION", "EXTENDED"],
			},
			tld: {
				type: "string",
				array: true,
				description:
					"Filters results by top-level domain. Incompatible with the `log`, `logApi`, `logOperator`, and `entryType` filters/dimensions.",
			},
			normalization: {
				type: "string",
				description:
					"Normalization method applied to the results. Refer to [Normalization methods](https://developers.cloudflare.com/radar/concepts/normalization/).",
				choices: ["RAW_VALUES", "PERCENTAGE"],
				defaultDescription: '"RAW_VALUES"',
			},
			"unique-entries": {
				type: "string",
				array: true,
				description:
					"Specifies whether to filter out duplicate certificates and pre-certificates. Set to true for unique entries only.",
				choices: ["true", "false"],
			},
			format: {
				type: "string",
				description: "Format in which results will be returned.",
				choices: ["JSON", "CSV"],
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
		}
	)
		.coerce("limit-per-group", finiteNumber("--limit-per-group"))
		.coerce("duration", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("entry-type", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("expiration-status", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("log-api", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("public-key-algorithm", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("signature-algorithm", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("validation-level", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		)
		.coerce("unique-entries", (values: string[]) =>
			values.flatMap((value) => value.split(","))
		);
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "timeseries-groups <dimension>",
	describe: "Get time series of certificate distribution by dimension",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "radar ct timeseries-groups",
				classification: {
					safeFlags: ["agg-interval", "normalization", "format", "dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					aggInterval: argv["agg-interval"],
					name: argv["name"],
					dateRange: argv["date-range"],
					dateStart: argv["date-start"],
					dateEnd: argv["date-end"],
					limitPerGroup: argv["limit-per-group"],
					ca: argv["ca"],
					caOwner: argv["ca-owner"],
					duration: argv["duration"],
					entryType: argv["entry-type"],
					expirationStatus: argv["expiration-status"],
					hasIps: argv["has-ips"],
					hasWildcards: argv["has-wildcards"],
					log: argv["log"],
					logApi: argv["log-api"],
					logOperator: argv["log-operator"],
					publicKeyAlgorithm: argv["public-key-algorithm"],
					signatureAlgorithm: argv["signature-algorithm"],
					validationLevel: argv["validation-level"],
					tld: argv["tld"],
					normalization: argv["normalization"],
					uniqueEntries: argv["unique-entries"],
					format: argv["format"],
				};
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf radar ct timeseries-groups",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/radar/ct/timeseries_groups/${argv["dimension"] == null ? "<dimension>" : encodeURIComponent(String(argv["dimension"]))}`,
						pathParams: { dimension: String(argv["dimension"] ?? "") },
						query: queryParams,
						bodyKind: "none",
					});
					return;
				}
				const client = await createCommandClient(argv);

				const result = await withProgress(`Loading`, async () =>
					client.send(operation, {
						dimension: argv["dimension"],
						...queryParams,
					})
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
