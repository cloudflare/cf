import { splitSqlQuery } from "@cloudflare/workers-utils";
import type { DumpOptions } from "./transfer.js";
import type { Miniflare } from "miniflare";
import { withLocalWorker } from "#lib/local-runtime.js";

type D1Database = Awaited<ReturnType<Miniflare["getD1Database"]>>;

function withLocalDatabase<T>(
	databaseId: string,
	persistTo: string | undefined,
	run: (db: D1Database) => Promise<T>
): Promise<T> {
	return withLocalWorker(
		persistTo,
		{ DATABASE: { type: "d1", id: databaseId } },
		async (mf) => run(await mf.getD1Database("DATABASE"))
	);
}

export async function importLocalSql(
	databaseId: string,
	persistTo: string | undefined,
	sql: string
): Promise<{ num_queries: number }> {
	const statements = splitSqlQuery(sql);
	return withLocalDatabase(databaseId, persistTo, async (db) => {
		// A single batch rolls back the whole import if any statement fails.
		const results = await db.batch(
			statements.map((statement) => db.prepare(statement))
		);
		return { num_queries: results.length };
	});
}

export function exportLocalSql(
	databaseId: string,
	persistTo: string | undefined,
	{ noSchema, noData, tables }: DumpOptions
): Promise<string> {
	return withLocalDatabase(databaseId, persistTo, async (db) => {
		// Miniflare recognizes this exact pragma and returns the dump as one row.
		const [lines] = await db
			.prepare("PRAGMA miniflare_d1_export(?,?,?);")
			.bind(noSchema, noData, ...tables)
			.raw<string[]>();
		if (lines === undefined) {
			throw new Error("Miniflare returned no SQL dump for the D1 export.");
		}
		return lines.join("\n");
	});
}
