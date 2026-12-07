import { type FileHandle, open } from "node:fs/promises";
import { UserError } from "@cloudflare/workers-utils";

export async function checkForSQLiteBinary(filename: string) {
	const buffer = Buffer.alloc(15);
	let fd: FileHandle | undefined;

	try {
		fd = await open(filename, "r");
		await fd.read(buffer, 0, 15);
	} catch {
		throw new UserError(
			`Unable to read SQL text file "${filename}". Please check the file path and try again.`,
			{ telemetryMessage: "d1 execute unable to read sql file" }
		);
	} finally {
		await fd?.close();
	}

	if (buffer.toString("utf8") === "SQLite format 3") {
		throw new UserError(
			"Provided file is a binary SQLite database file instead of an SQL text file. The execute command can only process SQL text files. Please export an SQL file from your SQLite database and try again.",
			{ telemetryMessage: "d1 execute provided sqlite binary file" }
		);
	}
}
