import { createHash } from "node:crypto";
import { open, stat } from "node:fs/promises";
import { Readable } from "node:stream";
import {
	fetchSignedTransfer,
	openRemoteTransfer,
	pollTransfer,
	transferOptions,
} from "../transfer.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { TransferRequest } from "../transfer.js";
import type { Stats } from "node:fs";
import type { FileHandle } from "node:fs/promises";
import type { Argv, CommandModule } from "yargs";
import { importD1 } from "#lib/api-operations.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { withTelemetry } from "#lib/telemetry/index.js";

// D1 uploads the SQL file to R2 in one request. The R2 limit is 5 GiB minus 5 MiB.
// https://developers.cloudflare.com/d1/best-practices/import-export-data/#known-limitations
// https://developers.cloudflare.com/r2/platform/limits/#footnotes
const MAX_IMPORT_BYTES = 5 * 1024 ** 3 - 5 * 1024 ** 2;
const SQLITE_HEADER = "SQLite format 3\0";

function builder(yargs: Argv<CommonYargsOptions>) {
	return transferOptions(yargs).option("file", {
		type: "string",
		demandOption: true,
		description: "Path to the SQL file to import",
	});
}

type Args = InferArgs<typeof builder>;

async function checkSqlFileUnchanged(sql: FileHandle, info: Stats) {
	const current = await sql.stat();
	if (
		current.size !== info.size ||
		current.mtimeMs !== info.mtimeMs ||
		current.ino !== info.ino ||
		current.dev !== info.dev
	) {
		throw new Error("The SQL file changed during import. Retry the import.");
	}
}

async function importRemotely(
	post: TransferRequest,
	sql: FileHandle,
	info: Stats
) {
	// Read the same file range twice without buffering the SQL or closing the handle.
	const range = { start: 0, end: info.size - 1, autoClose: false };
	const hash = createHash("md5");
	for await (const chunk of sql.createReadStream(range)) {
		hash.update(chunk);
	}
	await checkSqlFileUnchanged(sql, info);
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
		const source = sql.createReadStream(range);
		// Node and fetch use different TypeScript declarations for the same Web Stream.
		const body = Readable.toWeb(source, {
			strategy: new ByteLengthQueuingStrategy({
				highWaterMark: source.readableHighWaterMark,
			}),
		}) as unknown as ReadableStream<Uint8Array>;
		const upload = await fetchSignedTransfer(upload_url, "upload", {
			method: "PUT",
			headers: { "content-length": String(info.size) },
			body,
			duplex: "half",
		});
		await upload.body?.cancel();
		if (upload.headers.get("etag")?.replace(/^"|"$/g, "") !== etag) {
			throw new Error(
				"The uploaded SQL file's ETag does not match its MD5. Retry the import."
			);
		}
		await checkSqlFileUnchanged(sql, info);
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
		const info = await stat(argv.file);
		if (!info.isFile() || info.size === 0) {
			throw new Error("Pass a nonempty SQL file to --file.");
		}
		if (!argv.local && info.size > MAX_IMPORT_BYTES) {
			throw new Error(
				"A remote D1 import SQL file cannot exceed 5 GiB minus 5 MiB."
			);
		}
		await using sql = await open(argv.file, "r");
		const header = Buffer.alloc(SQLITE_HEADER.length);
		const { bytesRead } = await sql.read(header, 0, header.length, 0);
		if (header.toString("utf8", 0, bytesRead) === SQLITE_HEADER) {
			throw new Error(
				"The input is a SQLite database. Pass a SQL dump file to --file."
			);
		}
		if (argv.local) {
			const { importLocalSql } = await import("../local-transfer.js");
			const result = await withProgress("Importing SQL", async () => {
				const text = new TextDecoder().decode(await sql.readFile());
				await checkSqlFileUnchanged(sql, info);
				return importLocalSql(databaseId, argv.persistTo, text);
			});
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
				await withProgress("Importing SQL", () =>
					importRemotely(post, sql, info)
				)
			);
		}
	},
};

export default withTelemetry(command, {
	command: "d1 import",
	recordArgs: false,
});
