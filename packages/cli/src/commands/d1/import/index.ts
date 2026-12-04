import { createHash } from "node:crypto";
import { openAsBlob } from "node:fs";
import { stat } from "node:fs/promises";
import {
	fetchSignedTransfer,
	openRemoteTransfer,
	pollTransfer,
	transferOptions,
} from "../transfer.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { TransferRequest } from "../transfer.js";
import type { Argv, CommandModule } from "yargs";
import { importD1 } from "#lib/api-operations.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { withTelemetry } from "#lib/telemetry/index.js";

const MAX_IMPORT_BYTES = 5 * 1024 ** 3;
const SQLITE_HEADER = "SQLite format 3\0";

function builder(yargs: Argv<CommonYargsOptions>) {
	return transferOptions(yargs).option("file", {
		type: "string",
		demandOption: true,
		description: "Path to the SQL file to import",
	});
}

type Args = InferArgs<typeof builder>;

async function openSqlFile(file: string, local: boolean): Promise<Blob> {
	const info = await stat(file);
	if (!info.isFile() || info.size === 0) {
		throw new Error("Pass a nonempty SQL file to --file.");
	}
	const sql = await openAsBlob(file);
	if (!local && sql.size > MAX_IMPORT_BYTES) {
		throw new Error("A remote D1 import SQL file cannot exceed 5 GiB.");
	}
	const header = await sql.slice(0, SQLITE_HEADER.length).text();
	if (header === SQLITE_HEADER) {
		throw new Error(
			"The input is a SQLite database. Pass a SQL dump file to --file."
		);
	}
	return sql;
}

async function importRemotely(post: TransferRequest, sql: Blob) {
	const hash = createHash("md5");
	for await (const chunk of sql.stream()) {
		hash.update(chunk);
	}
	const etag = hash.digest("hex");
	let response = await post({ action: "init", etag });
	if ("upload_url" in response) {
		const { upload_url, filename } = response;
		if (
			typeof upload_url !== "string" ||
			typeof filename !== "string" ||
			!filename
		) {
			throw new Error("D1 returned an invalid import upload response.");
		}
		const upload = await fetchSignedTransfer(upload_url, "upload", {
			method: "PUT",
			body: sql,
		});
		await upload.body?.cancel();
		if (upload.headers.get("etag")?.replace(/^"|"$/g, "") !== etag) {
			throw new Error(
				"The uploaded SQL file's ETag does not match its MD5. Retry the import."
			);
		}
		response = await post({ action: "ingest", etag, filename });
	}
	return pollTransfer("import", response, (bookmark) =>
		post({ action: "poll", current_bookmark: bookmark })
	);
}

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "import <database-id>",
	describe: "Import a SQL file into a D1 database",
	builder,
	handler: async (argv) => {
		const databaseId = argv["database-id"];
		if (argv.dryRun) {
			formatOutput({
				command: "cf d1 import",
				databaseId,
				file: argv.file,
				dryRun: true,
				...(argv.local && { local: true, persistTo: argv.persistTo }),
			});
			return;
		}
		const sql = await openSqlFile(argv.file, argv.local === true);
		if (argv.local) {
			const { importLocalSql } = await import("../local-transfer.js");
			const result = await withProgress("Importing SQL", async () =>
				importLocalSql(databaseId, argv.persistTo, await sql.text())
			);
			formatOutput(result);
			return;
		}
		const post = await openRemoteTransfer(
			argv,
			importD1,
			"Importing will modify your D1 database and make it unavailable to serve queries until the import finishes."
		);
		if (post) {
			formatOutput(
				await withProgress("Importing SQL", () => importRemotely(post, sql))
			);
		}
	},
};

export default withTelemetry(command, {
	command: "d1 import",
	recordArgs: false,
});
