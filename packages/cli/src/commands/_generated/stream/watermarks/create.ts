import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/stream.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	prepareApiRequest,
	requestApi,
} from "#lib/auth.js";
import { compactBody, parseBody, setNestedValue } from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import {
	finiteNumber,
	formFile,
	readFileForFlag,
} from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 stream watermarks create\n\nCreates watermark profiles using a single `HTTP POST multipart/form-data` request."
		),
		{
			name: {
				type: "string",
				description: "A short description of the watermark profile.",
				defaultDescription: '""',
			},
			opacity: {
				type: "number",
				description:
					"The translucency of the image. A value of `0.0` makes the image completely transparent, and `1.0` makes the image completely opaque. Note that if the image is already semi-transparent, setting this to `1.0` will not make the image completely opaque.",
				defaultDescription: "1",
			},
			padding: {
				type: "number",
				description:
					"The whitespace between the adjacent edges (determined by position) of the video and the image. `0.0` indicates no padding, and `1.0` indicates a fully padded video width or length, as determined by the algorithm.",
				defaultDescription: "0.05",
			},
			position: {
				type: "string",
				description:
					"The location of the image. Valid positions are: `upperRight`, `upperLeft`, `lowerLeft`, `lowerRight`, and `center`. Note that `center` ignores the `padding` parameter.",
				defaultDescription: '"upperRight"',
			},
			scale: {
				type: "number",
				description:
					"The size of the image relative to the overall size of the video. This parameter will adapt to horizontal and vertical videos automatically. `0.0` indicates no scaling (use the size of the image as-is), and `1.0 `fills the entire video.",
				defaultDescription: "0.15",
			},
			url: {
				type: "string",
				description: "URL of the watermark image to copy.",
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
			file: {
				type: "string",
				description: "Path to a file to upload as the request body",
				allowFile: false,
			},
		}
	)
		.coerce("opacity", finiteNumber("--opacity"))
		.coerce("padding", finiteNumber("--padding"))
		.coerce("scale", finiteNumber("--scale"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create",
	describe: "Create watermark profiles via basic upload",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "stream watermarks create",
				classification: {
					safeFlags: ["dry-run"],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const client = await createCommandClient(argv);
				const accountId = argv.local
					? LOCAL_ACCOUNT_ID
					: await getAccountId({ dryRun: argv.dryRun });
				argv.accountId = accountId;

				if (
					argv.file !== undefined ||
					argv.body !== undefined ||
					argv["name"] !== undefined ||
					argv["opacity"] !== undefined ||
					argv["padding"] !== undefined ||
					argv["position"] !== undefined ||
					argv["scale"] !== undefined
				) {
					const formData = new FormData();
					if (argv.file !== undefined) {
						const fileContent = readFileForFlag(argv.file);
						formData.append("file", formFile(fileContent, argv.file));
					} else if (argv.body !== undefined) {
						formData.append("file", argv.body);
					}
					if (argv["name"] !== undefined)
						formData.append("name", String(argv["name"]));
					if (argv["opacity"] !== undefined)
						formData.append("opacity", String(argv["opacity"]));
					if (argv["padding"] !== undefined)
						formData.append("padding", String(argv["padding"]));
					if (argv["position"] !== undefined)
						formData.append("position", String(argv["position"]));
					if (argv["scale"] !== undefined)
						formData.append("scale", String(argv["scale"]));
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf stream watermarks create",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: {},
							request: prepareApiRequest(
								client,
								"POST",
								`/accounts/${accountId}/stream/watermarks`,
								{ body: formData }
							),
						});
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						requestApi<unknown>(
							client,
							"POST",
							`/accounts/${accountId}/stream/watermarks`,
							{ body: formData }
						)
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}

				if (argv.body !== undefined) {
					const bodyData = parseBody(argv.body);
					if (argv.dryRun) {
						await formatDryRun({
							command: "cf stream watermarks create",
							local: argv.local,
							persistTo: argv["persist-to"],
							method: "POST",
							pathParams: {},
							request: prepareApiRequest(
								client,
								"POST",
								`/accounts/${accountId}/stream/watermarks`,
								{ body: bodyData }
							),
						});
						return;
					}
					const result = await withProgress(`Creating`, async () =>
						requestApi<unknown>(
							client,
							"POST",
							`/accounts/${accountId}/stream/watermarks`,
							{ body: bodyData }
						)
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData: Record<string, unknown> = {};
				if (argv["name"] !== undefined)
					setNestedValue(bodyData, ["name"], argv["name"]);
				if (argv["opacity"] !== undefined)
					setNestedValue(bodyData, ["opacity"], argv["opacity"]);
				if (argv["padding"] !== undefined)
					setNestedValue(bodyData, ["padding"], argv["padding"]);
				if (argv["position"] !== undefined)
					setNestedValue(bodyData, ["position"], argv["position"]);
				if (argv["scale"] !== undefined)
					setNestedValue(bodyData, ["scale"], argv["scale"]);
				if (argv["url"] !== undefined)
					setNestedValue(bodyData, ["url"], argv["url"]);
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf stream watermarks create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						pathParams: {},
						request: prepareApiRequest(
							client,
							"POST",
							`/accounts/${accountId}/stream/watermarks`,
							{ body: bodyData }
						),
					});
					return;
				}
				const result = await withProgress(`Creating`, async () =>
					requestApi<unknown>(
						client,
						"POST",
						`/accounts/${accountId}/stream/watermarks`,
						{ body: bodyData }
					)
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
