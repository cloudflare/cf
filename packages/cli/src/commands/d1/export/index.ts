import { createWriteStream, statSync } from "node:fs";
import { mkdtemp, rename, rm } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { pipeline } from "node:stream/promises";
import { openTransfer, transferOptions } from "../transfer.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type {
	DumpOptions,
	PollingFailure,
	Transfer,
	TransferRequest,
} from "../transfer.js";
import type { Argv, CommandModule } from "yargs";
import { exportD1 } from "#lib/api-operations.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { withTelemetry } from "#lib/telemetry/index.js";
import { log } from "#lib/ui/log.js";
import { sanitizeTerminalText } from "#lib/ui/sanitize.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return (
		transferOptions(yargs)
			.option("output", {
				type: "string",
				demandOption: true,
				description: "Path to write the exported SQL file",
			})
			.option("table", {
				type: "string",
				array: true,
				requiresArg: true,
				description: "Table to export (repeat for multiple tables)",
			})
			.option("no-data", {
				type: "boolean",
				description: "Export only the schema",
			})
			.option("no-schema", {
				type: "boolean",
				description: "Export only the data",
			})
			// Yargs parses --no- prefixed flags as the negation of these options.
			.option("data", { type: "boolean", default: true, hidden: true })
			.option("schema", { type: "boolean", default: true, hidden: true })
			.check(({ data, schema }) => {
				if (!data && !schema) {
					throw new Error("Cannot combine --no-data and --no-schema.");
				}
				return true;
			})
	);
}

type Args = InferArgs<typeof builder>;

async function writeExport(
	output: string,
	write: (temporaryFile: string) => Promise<void>
): Promise<void> {
	const temporaryDir = await mkdtemp(join(dirname(output), ".cf-d1-export-"));
	const temporaryFile = join(temporaryDir, "dump.sql");
	try {
		await write(temporaryFile);
		await rename(temporaryFile, output);
	} finally {
		await rm(temporaryDir, { recursive: true, force: true });
	}
}

type ExportDumpOptions = {
	tables: string[];
	no_schema: boolean;
	no_data: boolean;
};

type ExportPollingResponse = {
	success?: true;
	at_bookmark: string;
	messages?: string[];
} & (
	| { status: "active" }
	| { status: "error"; error: string }
	| { status: "complete"; result: { signed_url: string } }
);

// Wrangler's exportRemotely and pollExport:
// https://github.com/cloudflare/workers-sdk/blob/61ffeeaecf19fc66284b01d3966aa16b1986fd40/packages/wrangler/src/d1/export.ts#L246
async function exportSql(
	{ post, fetchFile }: Transfer,
	output: string,
	{ tables, noData, noSchema }: DumpOptions
): Promise<void> {
	const dumpOptions = {
		no_schema: noSchema,
		no_data: noData,
		tables,
	};
	const finalResponse = await withProgress("Creating export", (update) =>
		pollExport(update, post, dumpOptions)
	);
	if (!finalResponse.result?.signed_url) {
		throw new Error("D1 returned no download URL for the export.");
	}
	const { signed_url } = finalResponse.result;
	await withProgress(
		`Downloading SQL to ${sanitizeTerminalText(output)}`,
		async () => {
			await writeExport(output, async (temporaryFile) => {
				const contents = await fetchFile(signed_url, "download");
				if (contents.status === 206) {
					await contents.body?.cancel();
					throw new Error(
						"The D1 export download returned only part of the SQL file."
					);
				}
				if (contents.body === null) {
					throw new Error("The D1 export download returned no SQL body.");
				}
				await pipeline(
					contents.body,
					createWriteStream(temporaryFile, { mode: 0o600 })
				);
			});
		}
	);
	log.info(`Downloaded to ${sanitizeTerminalText(output)} successfully!`);
}

async function pollExport(
	update: (message: string) => void,
	post: TransferRequest,
	dumpOptions: ExportDumpOptions,
	currentBookmark?: string,
	numPartsUploaded = 0
): Promise<Extract<ExportPollingResponse, { status: "complete" }>> {
	const response = await post<ExportPollingResponse | PollingFailure>({
		output_format: "polling",
		dump_options: dumpOptions,
		current_bookmark: currentBookmark,
	});

	if (response.success === false) {
		throw new Error(response.error);
	}
	response.messages?.forEach((line) => {
		if (line.startsWith("Uploaded part")) {
			// Parts can finish out of order. Display the count completed.
			update(`Uploaded part ${++numPartsUploaded}`);
		} else {
			update(sanitizeTerminalText(line));
		}
	});

	if (response.status === "complete") {
		return response;
	} else if (response.status === "error") {
		throw new Error(
			[response.error, ...(response.messages ?? [])].filter(Boolean).join("\n")
		);
	} else {
		if (response.status !== "active" || !response.at_bookmark) {
			throw new Error("D1 returned an invalid export status or bookmark.");
		}
		return pollExport(
			update,
			post,
			dumpOptions,
			response.at_bookmark,
			numPartsUploaded
		);
	}
}

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "export <database-id>",
	describe: "Export the contents or schema of your database as a .sql file",
	builder,
	handler: async (argv) => {
		const databaseId = argv["database-id"];
		const tables = argv.table ?? [];
		if (argv.dryRun) {
			formatOutput({
				command: "cf d1 export",
				databaseId,
				file: argv.output,
				tables,
				schema: argv.schema,
				data: argv.data,
				dryRun: true,
				...(argv.local && { local: true, persistTo: argv.persistTo }),
			});
			return;
		}
		const output = resolve(argv.output);
		const existing = statSync(output, { throwIfNoEntry: false });
		if (existing && !existing.isFile()) {
			throw new Error("Provide a file path for --output.");
		}
		const options = { tables, noData: !argv.data, noSchema: !argv.schema };
		const transfer = await openTransfer(
			argv,
			exportD1,
			"Your D1 database will be unavailable to serve queries while it prepares the export."
		);
		if (!transfer) {
			return;
		}
		log.info(
			`Executing on ${argv.local ? "local" : "remote"} database ${databaseId}:`
		);
		await exportSql(transfer, output, options);
		formatOutput({ file: argv.output });
	},
};

export default withTelemetry(command, {
	command: "d1 export",
	recordArgs: false,
});
