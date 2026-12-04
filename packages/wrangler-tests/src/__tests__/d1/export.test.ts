import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { http, HttpResponse } from "msw/http";
import { describe, it } from "vite-plus/test";
import { mockAccountId, mockApiToken } from "../helpers/mock-account-id";
import { mockConsoleMethods } from "../helpers/mock-console";
import { mockConfirm } from "../helpers/mock-dialogs";
import { useMockIsTTY } from "../helpers/mock-istty";
import { createFetchResult, msw } from "../helpers/msw";
import { runInTempDir } from "../helpers/run-in-tmp";
import { runWrangler } from "../helpers/run-wrangler";

const databaseId = "51e7c314-456e-4167-b6c3-869ad188fc23";
const output = "dump.sql";
const exportCommand = `d1 export ${databaseId}`;
const remoteExport = `${exportCommand} --output ${output}`;
const localExport = `${remoteExport} --local --persist-to state`;
const pragma = "PRAGMA defer_foreign_keys=TRUE;";
const warning =
	"Your D1 database will be unavailable to serve queries while it prepares the export. Continue?";

describe("export", () => {
	mockAccountId();
	mockApiToken();
	mockConsoleMethods();
	runInTempDir();
	const { setIsTTY } = useMockIsTTY();

	it("should throw if output is missing", async ({ expect }) => {
		setIsTTY(false);
		await expect(runWrangler(exportCommand)).rejects.toThrow(
			"Missing required argument: output"
		);
	});

	it("should throw if output is a directory", async ({ expect }) => {
		setIsTTY(false);
		mkdirSync(output);
		await expect(runWrangler(remoteExport)).rejects.toThrow(
			"Provide a file path for --output."
		);
	});

	// cf uses remote mode by default and has no --remote flag.
	it.skip("should throw if local and remote are both set");

	it("should handle local", async ({ expect }) => {
		setIsTTY(false);
		await runWrangler(localExport);
		expect(readFileSync(output, "utf8")).toBe(pragma);

		await importSql(`
			CREATE TABLE foo(id INTEGER PRIMARY KEY, value TEXT);
			CREATE TABLE bar(id INTEGER PRIMARY KEY, value TEXT);
			INSERT INTO foo (value) VALUES ('xxx'),('yyy'),('zzz');
			INSERT INTO bar (value) VALUES ('aaa'),('bbb'),('ccc');
		`);
		const createFoo = "CREATE TABLE foo(id INTEGER PRIMARY KEY, value TEXT);";
		const createBar = "CREATE TABLE bar(id INTEGER PRIMARY KEY, value TEXT);";
		const insertFoo = [
			`INSERT INTO "foo" ("id","value") VALUES(1,'xxx');`,
			`INSERT INTO "foo" ("id","value") VALUES(2,'yyy');`,
			`INSERT INTO "foo" ("id","value") VALUES(3,'zzz');`,
		];
		const insertBar = [
			`INSERT INTO "bar" ("id","value") VALUES(1,'aaa');`,
			`INSERT INTO "bar" ("id","value") VALUES(2,'bbb');`,
			`INSERT INTO "bar" ("id","value") VALUES(3,'ccc');`,
		];

		await runWrangler(localExport);
		expect(readFileSync(output, "utf8")).toBe(
			[pragma, createFoo, ...insertFoo, createBar, ...insertBar].join("\n")
		);

		await runWrangler(`${localExport} --no-data`);
		expect(readFileSync(output, "utf8")).toBe(
			[pragma, createFoo, createBar].join("\n")
		);

		await runWrangler(`${localExport} --no-schema`);
		expect(readFileSync(output, "utf8")).toBe(
			[pragma, ...insertFoo, ...insertBar].join("\n")
		);

		await runWrangler(`${localExport} --table foo`);
		expect(readFileSync(output, "utf8")).toBe(
			[pragma, createFoo, ...insertFoo].join("\n")
		);
	});

	it("should handle remote", async ({ expect }) => {
		setIsTTY(false);
		const requests = mockExport();
		await runWrangler(`${remoteExport} --force`);
		expect(requests).toHaveLength(2);
		expect(requests[1]).toMatchObject({ current_bookmark: "yyyy" });
		expect(readFileSync(output, "utf8")).toBe(pragma);
	});

	it("should prompt for confirmation when exporting remotely in interactive mode", async ({
		expect,
	}) => {
		setIsTTY(true);
		mockConfirm({
			text: warning,
			options: { defaultValue: false },
			result: true,
		});
		mockExport();
		await runWrangler(remoteExport);
		expect(readFileSync(output, "utf8")).toBe(pragma);
	});

	it("should not export when confirmation is rejected", async ({ expect }) => {
		setIsTTY(true);
		mockConfirm({ text: warning, result: false });
		const requests = mockExport();
		await runWrangler(remoteExport);
		expect(requests).toHaveLength(0);
		expect(existsSync(output)).toBe(false);
	});

	it("should skip confirmation when --skip-confirmation flag is used", async ({
		expect,
	}) => {
		setIsTTY(true);
		mockExport();
		// cf calls Wrangler's confirmation bypass --force.
		await runWrangler(`${remoteExport} --force`);
		expect(readFileSync(output, "utf8")).toBe(pragma);
	});

	it("should handle remote presigned URL errors", async ({ expect }) => {
		setIsTTY(false);
		mockExport({ status: 403, body: "Access Denied" });
		await expect(runWrangler(`${remoteExport} --force`)).rejects.toThrow(
			"Could not download the D1 SQL file (HTTP 403)."
		);
		expect(existsSync(output)).toBe(false);
	});

	// cf takes a database UUID directly in both local and remote mode.
	it.skip("should export locally without database_id");
	it.skip(
		"should fail when database_id absent from config and not found in API"
	);

	it("should handle multiple tables", async ({ expect }) => {
		setIsTTY(false);
		await importSql(`
			CREATE TABLE foo(id INTEGER PRIMARY KEY, value TEXT);
			CREATE TABLE bar(id INTEGER PRIMARY KEY, value TEXT);
			CREATE TABLE baz(id INTEGER PRIMARY KEY, value TEXT);
			INSERT INTO foo (value) VALUES ('xxx'),('yyy'),('zzz');
			INSERT INTO bar (value) VALUES ('aaa'),('bbb'),('ccc');
			INSERT INTO baz (value) VALUES ('111'),('222'),('333');
		`);
		await runWrangler(`${localExport} --table foo --table baz`);
		expect(readFileSync(output, "utf8")).toBe(
			[
				pragma,
				"CREATE TABLE foo(id INTEGER PRIMARY KEY, value TEXT);",
				`INSERT INTO "foo" ("id","value") VALUES(1,'xxx');`,
				`INSERT INTO "foo" ("id","value") VALUES(2,'yyy');`,
				`INSERT INTO "foo" ("id","value") VALUES(3,'zzz');`,
				"CREATE TABLE baz(id INTEGER PRIMARY KEY, value TEXT);",
				`INSERT INTO "baz" ("id","value") VALUES(1,'111');`,
				`INSERT INTO "baz" ("id","value") VALUES(2,'222');`,
				`INSERT INTO "baz" ("id","value") VALUES(3,'333');`,
			].join("\n")
		);
	});
});

async function importSql(sql: string) {
	writeFileSync("data.sql", sql);
	await runWrangler(
		`d1 import ${databaseId} --local --persist-to state --file data.sql`
	);
}

function mockExport({ status = 200, body = pragma } = {}) {
	const requests: unknown[] = [];
	const endpoint = `*/accounts/some-account-id/d1/database/${databaseId}/export`;
	const signedUrl = "https://example.com/xxxx-yyyy.sql";
	msw.use(
		http.post(
			endpoint,
			async ({ request }) => {
				requests.push(await request.json());
				return HttpResponse.json(
					createFetchResult({ status: "active", at_bookmark: "yyyy" }),
					{ status: 202 }
				);
			},
			{ once: true }
		),
		http.post(
			endpoint,
			async ({ request }) => {
				requests.push(await request.json());
				return HttpResponse.json(
					createFetchResult({
						status: "complete",
						result: { signed_url: signedUrl },
					})
				);
			},
			{ once: true }
		),
		http.get(signedUrl, () => HttpResponse.text(body, { status }), {
			once: true,
		})
	);
	return requests;
}
