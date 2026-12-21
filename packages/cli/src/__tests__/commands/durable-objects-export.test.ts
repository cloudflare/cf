import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { runInTempDir } from "@cloudflare/workers-utils/test-helpers";
import { http, HttpResponse } from "msw/http";
import { beforeEach, describe, expect, it } from "vite-plus/test";
import { unpackExport } from "../../commands/durable-objects/export/unpack.js";
import { captureOutput } from "../helpers/capture-output.js";
import { server, setupMsw, TEST_BASE_URL } from "../helpers/msw.js";
import { runCf } from "../helpers/run-cf.js";

/**
 * `cf durable-objects export` is hand-written: it finds the namespace from
 * the Worker and class, and turns the API's zip of a database and its WAL
 * into one SQLite file. The fixture is a real export of a table `t` holding
 * 1, 2 and 3, all three rows still in the WAL. The second fixture is the same
 * with a BOOKMARK.txt entry appended, as complete exports now carry.
 */

const FIXTURE = fileURLToPath(
	new URL("fixtures/do-export.zip", import.meta.url)
);
const BOOKMARKED = fileURLToPath(
	new URL("fixtures/do-export-bookmark.zip", import.meta.url)
);
const BOOKMARK = "0000000a-0000001c-0000513a-6c9e3d5b0f2a4c18b7d0e9a1f3c5b7d9";

const NAMESPACES = [
	{ id: "ns-room", script: "chat", class: "Room", use_sqlite: true },
	{ id: "ns-kv", script: "chat", class: "Legacy", use_sqlite: false },
	{ id: "ns-a", script: "wfp", class: "Room", use_sqlite: true },
	{ id: "ns-b", script: "wfp", class: "Room", use_sqlite: true },
];

function rows(file: string) {
	const db = new DatabaseSync(file);
	try {
		return {
			ids: db
				.prepare("SELECT i FROM t ORDER BY i")
				.all()
				.map((r) => r.i),
			integrity: db.prepare("PRAGMA integrity_check").get()?.integrity_check,
			journal: db.prepare("PRAGMA journal_mode").get()?.journal_mode,
		};
	} finally {
		db.close();
	}
}

describe("cf durable-objects export", () => {
	runInTempDir();
	setupMsw();

	const ENV = {
		CI: "true",
		CLOUDFLARE_API_TOKEN: "test-token",
		CLOUDFLARE_API_BASE_URL: TEST_BASE_URL,
		CLOUDFLARE_ACCOUNT_ID: "test-account",
	};
	const NS = `${TEST_BASE_URL}/accounts/test-account/workers/durable_objects/namespaces`;

	let output: ReturnType<typeof captureOutput>;
	let exports: string[];

	beforeEach(() => {
		output = captureOutput();
		exports = [];
		server.use(
			http.get(NS, ({ request }) => {
				const page = new URL(request.url).searchParams.get("page");
				return HttpResponse.json({
					success: true,
					errors: [],
					messages: [],
					result: page === "1" ? NAMESPACES : [],
				});
			}),
			http.get(`${NS}/:namespace/export`, ({ request, params }) => {
				const { search } = new URL(request.url);
				exports.push(`${String(params.namespace)}${search}`);
				if (search.includes("=busy")) {
					return HttpResponse.json(
						{ result: {}, success: false, errors: ["busy"], messages: [] },
						{ status: 503 }
					);
				}
				if (search.includes("=typo")) {
					return HttpResponse.json(
						{
							result: {},
							success: false,
							errors: ["Durable Object has no stored data"],
							messages: [],
						},
						{ status: 404 }
					);
				}
				return new HttpResponse(readFileSync(BOOKMARKED), {
					headers: { "content-type": "application/octet-stream" },
				});
			})
		);
	});

	const run = (...args: string[]) =>
		runCf(["durable-objects", "export", ...args], ENV);

	it("folds the WAL into a standalone database", async () => {
		expect(await unpackExport(FIXTURE, "out.sqlite")).toEqual({
			incomplete: false,
			bookmark: null,
		});
		expect(existsSync("out.sqlite-wal")).toBe(false);
		expect(rows("out.sqlite")).toEqual({
			ids: [1, 2, 3],
			integrity: "ok",
			journal: "delete",
		});
	});

	it("reads the bookmark of the exported state", async () => {
		expect(await unpackExport(BOOKMARKED, "out.sqlite")).toEqual({
			incomplete: false,
			bookmark: BOOKMARK,
		});
		expect(rows("out.sqlite").ids).toEqual([1, 2, 3]);
	});

	it("rejects a truncated download", async () => {
		const zip = readFileSync(FIXTURE);
		writeFileSync("cut.zip", zip.subarray(0, zip.length - 100));
		await expect(unpackExport("cut.zip", "cut.sqlite")).rejects.toThrow(
			/truncated/
		);
	});

	it("keeps an earlier export when unpacking fails", async () => {
		// Same-length rename, so the archive's offsets stay valid.
		const zip = readFileSync(FIXTURE);
		const wal = Buffer.from("main.sqlite-wal");
		for (let i = zip.indexOf(wal); i !== -1; i = zip.indexOf(wal, i + 1)) {
			zip.write("main.sqlite-old", i);
		}
		writeFileSync("nowal.zip", zip);
		writeFileSync("good.sqlite", "earlier export");
		await expect(unpackExport("nowal.zip", "good.sqlite")).rejects.toThrow(
			/missing/
		);
		expect(readFileSync("good.sqlite", "utf8")).toBe("earlier export");
		expect(readdirSync(".").filter((f) => f.startsWith("good"))).toEqual([
			"good.sqlite",
		]);
	});

	it("exports an object by Worker, class and name", async () => {
		const { exitCode } = await run(
			"--worker",
			"chat",
			"--class",
			"Room",
			"--name",
			"lobby"
		);
		expect(exitCode).toBe(0);
		expect(exports).toEqual([
			"ns-room?durable_object_name=lobby&jurisdiction=none",
		]);
		expect(rows("lobby.sqlite").ids).toEqual([1, 2, 3]);
		expect(existsSync("lobby.sqlite.download.zip")).toBe(false);
		expect(output.stdout()).toContain("lobby.sqlite");
		expect(output.stdout()).toContain(`"bookmark": "${BOOKMARK}"`);
	});

	it("exports an object by ID", async () => {
		await run(
			"--worker",
			"chat",
			"--class",
			"Room",
			"--id",
			"abc",
			"-o",
			"x.db"
		);
		expect(exports).toEqual(["ns-room?durable_object_id=abc"]);
		expect(rows("x.db").ids).toEqual([1, 2, 3]);
	});

	it("takes a namespace ID in place of the Worker and class", async () => {
		await run(
			"--namespace-id",
			"ns-b",
			"--name",
			"lobby",
			"--jurisdiction",
			"eu"
		);
		expect(exports).toEqual(["ns-b?durable_object_name=lobby&jurisdiction=eu"]);
	});

	it("exports by namespace ID and object ID", async () => {
		await run("--namespace-id", "ns-b", "--id", "abc");
		expect(exports).toEqual(["ns-b?durable_object_id=abc"]);
	});

	it("passes the us jurisdiction", async () => {
		await run(
			"--worker",
			"chat",
			"--class",
			"Room",
			"--name",
			"lobby",
			"--jurisdiction",
			"us"
		);
		expect(exports).toEqual([
			"ns-room?durable_object_name=lobby&jurisdiction=us",
		]);
	});

	it("exports at a bookmark or a time", async () => {
		const room = ["--worker", "chat", "--class", "Room"];
		await run(...room, "--name", "lobby", "--bookmark", BOOKMARK);
		await run(...room, "--id", "abc", "--timestamp", "1700000000");
		await run(
			"--namespace-id",
			"ns-b",
			"--name",
			"lobby",
			"--timestamp",
			"2023-11-14T23:13:20+01:00"
		);
		const time = "timestamp=2023-11-14T22%3A13%3A20.000Z";
		expect(exports).toEqual([
			`ns-room?durable_object_name=lobby&jurisdiction=none&bookmark=${BOOKMARK}`,
			`ns-room?durable_object_id=abc&${time}`,
			`ns-b?durable_object_name=lobby&jurisdiction=none&${time}`,
		]);
	});

	it("refuses a malformed bookmark or time before any request", async () => {
		const ns = ["--namespace-id", "ns-b", "--name", "lobby"];
		await expect(run(...ns, "--bookmark", "abc")).rejects.toThrow(
			/^Invalid bookmark 'abc'\./
		);
		await expect(
			run(...ns, "--bookmark", BOOKMARK.toUpperCase())
		).rejects.toThrow(/Invalid bookmark/);
		await expect(run(...ns, "--timestamp", "2023-11-14")).rejects.toThrow(
			/^Invalid timestamp '2023-11-14'\./
		);
		await expect(run(...ns, "--timestamp", "soon")).rejects.toThrow(
			/Invalid timestamp/
		);
		expect(exports).toEqual([]);
	});

	it("keeps a name from escaping the current directory", async () => {
		await run("--worker", "chat", "--class", "Room", "--name", "../a/b");
		expect(existsSync(".._a_b.sqlite")).toBe(true);
	});

	it("lists the Worker's classes when the class is wrong", async () => {
		await expect(
			run("--worker", "chat", "--class", "Rooms", "--name", "lobby")
		).rejects.toThrow(
			/^Worker chat has no Durable Object class Rooms\. Its classes:\n {2}Room\n {2}Legacy$/
		);
		await expect(
			run("--worker", "chats", "--class", "Room", "--name", "lobby")
		).rejects.toThrow(/No Worker chats with Durable Object classes/);
		expect(exports).toEqual([]);
	});

	it("explains a 404 as a likely mistyped name", async () => {
		await expect(
			run("--worker", "chat", "--class", "Room", "--name", "typo")
		).rejects.toThrow(
			/Durable Object typo has no stored data\. Names are exact/
		);
		expect(existsSync("typo.sqlite")).toBe(false);
		await expect(
			run("--namespace-id", "ns-x", "--name", "typo")
		).rejects.toThrow(/check it, --namespace-id, and --jurisdiction/);
	});

	it("asks to retry when the service is busy", async () => {
		await expect(
			run("--worker", "chat", "--class", "Room", "--name", "busy")
		).rejects.toThrow(/Try again/);
	});

	it("refuses key-value namespaces", async () => {
		await expect(
			run("--worker", "chat", "--class", "Legacy", "--name", "x")
		).rejects.toThrow(/key-value/);
	});

	it("asks for --namespace-id when the Worker and class are ambiguous", async () => {
		await expect(
			run("--worker", "wfp", "--class", "Room", "--name", "x")
		).rejects.toThrow(/`--namespace-id` from:\n {2}ns-a\n {2}ns-b/);
	});

	it.each([
		["--worker", "chat"],
		["--class", "Room"],
	])(
		"requires both --worker and --class without --namespace-id (%s alone)",
		async (flag, value) => {
			await expect(run(flag, value, "--name", "lobby")).rejects.toThrow(
				/Pass --worker and --class, or pass --namespace-id/
			);
			expect(exports).toEqual([]);
		}
	);

	it("requires --name or --id", async () => {
		await expect(run("--namespace-id", "ns-b")).rejects.toThrow(
			/Pass --name or --id/
		);
		expect(exports).toEqual([]);
	});

	it("refuses --name with --id", async () => {
		await expect(
			run("--namespace-id", "ns-b", "--name", "lobby", "--id", "abc")
		).rejects.toThrow(/mutually exclusive/);
		expect(exports).toEqual([]);
	});

	it.each([
		["--worker", "chat"],
		["--class", "Room"],
	])("refuses %s with --namespace-id", async (flag, value) => {
		await expect(
			run("--namespace-id", "ns-b", flag, value, "--name", "lobby")
		).rejects.toThrow(/mutually exclusive/);
		expect(exports).toEqual([]);
	});

	it("rejects the old positional syntax", async () => {
		await expect(run("chat", "Room", "lobby")).rejects.toThrow(
			/Unknown commands: chat, Room, lobby/
		);
		expect(exports).toEqual([]);
	});

	it("refuses conflicting options", async () => {
		await expect(
			run(
				"--worker",
				"chat",
				"--class",
				"Room",
				"--id",
				"abc",
				"--jurisdiction",
				"eu"
			)
		).rejects.toThrow(/mutually exclusive/);
		await expect(
			run(
				"--namespace-id",
				"ns-b",
				"--name",
				"x",
				"--bookmark",
				BOOKMARK,
				"--timestamp",
				"1"
			)
		).rejects.toThrow(/mutually exclusive/);
		expect(exports).toEqual([]);
	});

	it("shows the request on --dry-run without sending it", async () => {
		const { exitCode } = await run(
			"--worker",
			"chat",
			"--class",
			"Room",
			"--name",
			"lobby",
			"--timestamp",
			"1700000000",
			"--dry-run"
		);
		expect(exitCode).toBe(0);
		expect(exports).toEqual([]);
		expect(existsSync("lobby.sqlite")).toBe(false);
		expect(output.stdout()).toContain("<namespace of chat Room>");
		expect(output.stdout()).toContain(
			`"timestamp": "2023-11-14T22:13:20.000Z"`
		);
	});
});
