import { createWriteStream, statSync } from "node:fs";
import { mkdtemp, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { pipeline } from "node:stream/promises";
import {
	fetchSignedTransfer,
	openRemoteTransfer,
	pollTransfer,
	transferOptions,
} from "../transfer.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { DumpOptions, TransferRequest } from "../transfer.js";
import type { Argv, CommandModule } from "yargs";
import { exportD1 } from "#lib/api-operations.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { withTelemetry } from "#lib/telemetry/index.js";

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

async function exportRemotely(
	post: TransferRequest,
	{ tables, noData, noSchema }: DumpOptions,
	temporaryFile: string
): Promise<void> {
	const request = {
		output_format: "polling",
		dump_options: { tables, no_data: noData, no_schema: noSchema },
	};
	const { signed_url } = await withProgress("Preparing D1 export", async () =>
		pollTransfer("export", await post(request), (bookmark) =>
			post({ ...request, current_bookmark: bookmark })
		)
	);
	if (typeof signed_url !== "string") {
		throw new Error("D1 returned no download URL for the export.");
	}
	await withProgress("Downloading SQL", async () => {
		const download = await fetchSignedTransfer(signed_url, "download");
		if (download.status === 206) {
			await download.body?.cancel();
			throw new Error(
				"The D1 export download returned only part of the SQL file."
			);
		}
		if (download.body === null) {
			throw new Error("The D1 export download returned no SQL body.");
		}
		await pipeline(
			download.body,
			createWriteStream(temporaryFile, { mode: 0o600 })
		);
	});
}

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "export <database-id>",
	describe: "Export a D1 database to a SQL file",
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
		if (argv.local) {
			const { exportLocalSql } = await import("../local-transfer.js");
			await withProgress("Exporting SQL", () =>
				writeExport(output, async (temporaryFile) => {
					const sql = await exportLocalSql(databaseId, argv.persistTo, options);
					await writeFile(temporaryFile, sql, { mode: 0o600 });
				})
			);
		} else {
			const post = await openRemoteTransfer(
				argv,
				exportD1,
				"Your D1 database will be unavailable to serve queries while it prepares the export."
			);
			if (!post) {
				return;
			}
			await writeExport(output, (temporaryFile) =>
				exportRemotely(post, options, temporaryFile)
			);
		}
		formatOutput({ file: argv.output });
	},
};

export default withTelemetry(command, {
	command: "d1 export",
	recordArgs: false,
});
