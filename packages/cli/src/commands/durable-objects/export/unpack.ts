import { createWriteStream } from "node:fs";
import { rename, rm } from "node:fs/promises";
import { text } from "node:stream/consumers";
import { pipeline } from "node:stream/promises";
import { openPromise } from "yauzl";

/**
 * Turns a Durable Object export, a zip of `main.sqlite` and
 * `main.sqlite-wal`, into one SQLite file: unzip both side by side, then let
 * SQLite fold the WAL into the database by leaving WAL mode.
 *
 * Writes the database in `zipPath` to `outPath`, replacing it only on
 * success. Returns whether the export says it is incomplete, i.e. older than
 * the object's current state, and the bookmark of the exported state, if the
 * export has one.
 */
export async function unpackExport(
	zipPath: string,
	outPath: string
): Promise<{ incomplete: boolean; bookmark: string | null }> {
	const tmp = `${outPath}.partial`;
	const targets = new Map([
		["main.sqlite", tmp],
		["main.sqlite-wal", `${tmp}-wal`],
	]);
	const zip = await openPromise(zipPath).catch((cause: unknown) => {
		throw new Error("Export archive is truncated or corrupt.", { cause });
	});
	const names = new Set<string>();
	let bookmark: string | null = null;
	try {
		for await (const entry of zip.eachEntry()) {
			names.add(entry.fileName);
			const target = targets.get(entry.fileName);
			if (target !== undefined) {
				const stream = await zip.openReadStreamPromise(entry);
				await pipeline(stream, createWriteStream(target));
			} else if (entry.fileName === "BOOKMARK.txt") {
				const stream = await zip.openReadStreamPromise(entry);
				bookmark = (await text(stream)).trim() || null;
			}
		}
		if (!names.has("main.sqlite") || !names.has("main.sqlite-wal")) {
			throw new Error("Export archive is missing main.sqlite or its WAL.");
		}
		// Loaded here so other commands never trigger Node 22's warning.
		const { DatabaseSync } = await import("node:sqlite");
		const db = new DatabaseSync(tmp);
		try {
			db.exec("PRAGMA journal_mode = DELETE");
		} finally {
			db.close();
		}
		await rename(tmp, outPath);
	} finally {
		for (const suffix of ["", "-wal", "-shm"]) {
			await rm(`${tmp}${suffix}`, { force: true });
		}
	}
	return { incomplete: names.has("INCOMPLETE.txt"), bookmark };
}
