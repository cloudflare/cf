import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { runInTempDir } from "@cloudflare/workers-utils/test-helpers";
import { convertV4MiniflareOptions, Miniflare } from "miniflare";
import { describe, expect, it } from "vite-plus/test";
import { mockOutputStreams } from "../helpers/capture-output.js";
import { runCf } from "../helpers/run-cf.js";

const DATABASE_ID = "51e7c314-456e-4167-b6c3-869ad188fc23";
const COPY_ID = "7a90e9cf-a114-4876-83ec-fabd4c4cf324";
const STATE_ARGS = ["--persist-to", "local state"];

async function runLocal(
	command: string,
	args: string[],
	databaseId = DATABASE_ID
) {
	const result = await runCf(["d1", command, databaseId, "--local", ...args], {
		CI: "true",
		CLOUDFLARE_API_TOKEN: undefined,
		CLOUDFLARE_ACCOUNT_ID: undefined,
	});
	expect(result).toEqual({ exitCode: 0 });
}

describe("local D1 SQL transfers", () => {
	runInTempDir();
	const output = mockOutputStreams();

	it("round-trips a SQL dump through the state used by d1 raw", async () => {
		writeFileSync(
			"source.sql",
			`CREATE TABLE users (name TEXT PRIMARY KEY);
INSERT INTO users VALUES ('Zoë; O''Brien');`
		);

		await runLocal("import", ["--file", "source.sql", ...STATE_ARGS]);
		expect(JSON.parse(output.getAndClearOut())).toEqual({ num_queries: 2 });
		await runLocal("raw", [
			"--sql",
			"INSERT INTO users VALUES ('Ada');",
			...STATE_ARGS,
		]);
		await runLocal("export", ["--output", "dump.sql", ...STATE_ARGS]);
		await runLocal("import", ["--file", "dump.sql", ...STATE_ARGS], COPY_ID);

		output.getAndClearOut();
		await runLocal(
			"raw",
			["--sql", "SELECT name FROM users ORDER BY rowid;", ...STATE_ARGS],
			COPY_ID
		);
		expect(JSON.parse(output.out)).toMatchObject([
			{ results: { rows: [["Zoë; O'Brien"], ["Ada"]] } },
		]);
	});

	it("shares D1 with a running Miniflare worker using the same state", async () => {
		const peer = new Miniflare({
			...convertV4MiniflareOptions({
				modules: true,
				script: "export default {};",
				d1Databases: { DB: DATABASE_ID },
				resourcePersistencePath: resolve("local state", "v3"),
				cf: false,
			}),
			enableDevRegistry: true,
			unsafeEnableSharedStorage: true,
			isolatedResourcePersistencePath: resolve("peer-isolated"),
		});
		try {
			const db = await peer.getD1Database("DB");
			await db.prepare("CREATE TABLE users (name TEXT);").run();
			writeFileSync("source.sql", "INSERT INTO users VALUES ('Ada');");
			await runLocal("import", ["--file", "source.sql", ...STATE_ARGS]);
			expect(await db.prepare("SELECT name FROM users;").raw()).toEqual([
				["Ada"],
			]);
			await db.prepare("INSERT INTO users VALUES ('Grace');").run();
			await runLocal("export", ["--output", "dump.sql", ...STATE_ARGS]);
			expect(readFileSync("dump.sql", "utf8")).toMatch(
				/INSERT INTO .*users.*Grace/
			);
		} finally {
			await peer.dispose();
		}
	});

	it("exports filtered schema or data from the default project state", async () => {
		writeFileSync("cloudflare.config.ts", "export default {};");
		writeFileSync(
			"source.sql",
			`CREATE TABLE users (name TEXT);
INSERT INTO users VALUES ('Ada');
CREATE TABLE posts (title TEXT);
INSERT INTO posts VALUES ('Hello');`
		);

		await runLocal("import", ["--file", "source.sql"]);
		await runLocal("export", [
			"--output",
			"schema.sql",
			"--no-data",
			"--table",
			"posts",
			"--persist-to",
			".cloudflare/state",
		]);
		expect(readFileSync("schema.sql", "utf8")).toBe(
			"PRAGMA defer_foreign_keys=TRUE;\nCREATE TABLE posts (title TEXT);"
		);

		await runLocal("export", [
			"--output",
			"data.sql",
			"--no-schema",
			"--table",
			"users",
			"--table",
			"posts",
		]);
		const data = readFileSync("data.sql", "utf8");
		expect(data).toMatch(/INSERT INTO .*users.*Ada/);
		expect(data).toMatch(/INSERT INTO .*posts.*Hello/);
		expect(data).not.toContain("CREATE TABLE");
	});

	it("rolls back earlier statements when a local import fails", async () => {
		writeFileSync(
			"source.sql",
			"CREATE TABLE users (name TEXT); INSERT INTO missing VALUES ('Ada');"
		);

		await expect(
			runLocal("import", ["--file", "source.sql", ...STATE_ARGS])
		).rejects.toThrow(/no such table: missing/);
		output.getAndClearOut();
		await runLocal("raw", [
			"--sql",
			"SELECT name FROM sqlite_schema WHERE name = 'users';",
			...STATE_ARGS,
		]);
		expect(JSON.parse(output.out)).toMatchObject([{ results: { rows: [] } }]);
	});

	it("preserves an existing dump if Miniflare cannot export the database", async () => {
		await runLocal("raw", [
			"--sql",
			"CREATE VIRTUAL TABLE search USING fts5(content);",
			...STATE_ARGS,
		]);
		writeFileSync("dump.sql", "previous dump");
		await expect(
			runLocal("export", ["--output", "dump.sql", ...STATE_ARGS])
		).rejects.toThrow(/cannot export databases with Virtual Tables/i);
		expect(readFileSync("dump.sql", "utf8")).toBe("previous dump");
		expect(
			readdirSync(".").filter((path) => path.startsWith(".cf-d1-export-"))
		).toEqual([]);
	});

	it.each([
		["import", "--file"],
		["export", "--output"],
	])(
		"previews a local %s without opening the SQL file or creating state",
		async (command, fileFlag) => {
			await runLocal(command, [
				fileFlag,
				"dump.sql",
				"--dry-run",
				...STATE_ARGS,
			]);
			expect(JSON.parse(output.out)).toMatchObject({
				command: `cf d1 ${command}`,
				databaseId: DATABASE_ID,
				local: true,
				persistTo: "local state",
				dryRun: true,
			});
			expect(existsSync("local state")).toBe(false);
			expect(existsSync("dump.sql")).toBe(false);
		}
	);
});
