import { appendFileSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { UsageCollector } from "../../../commands/dev/usage/collector.js";
import { startUsageTracking } from "../../../commands/dev/usage/index.js";
import {
	RATE_WINDOW_MS,
	UsageLedger,
} from "../../../commands/dev/usage/ledger.js";
import { METERS } from "../../../commands/dev/usage/meters.js";
import { buildUsageReport } from "../../../commands/dev/usage/report.js";
import { parseUsageFlags } from "../../../commands/dev/usage/run.js";
import {
	formatCompact,
	renderUsage,
} from "../../../commands/dev/usage/table.js";
import { parseUsageLine } from "../../../commands/dev/usage/usage-event.js";

const line = (fields: Record<string, unknown>) =>
	JSON.stringify({ v: 1, ...fields });

const known = (meter: keyof typeof METERS) =>
	({ kind: "known", meter }) as const;

describe("parseUsageLine", () => {
	it("parses a known meter", () => {
		expect(
			parseUsageLine(
				line({ worker: "api", meter: "d1.rows_written", quantity: 42 })
			)
		).toEqual({
			ok: true,
			event: { worker: "api", meter: known("d1.rows_written"), quantity: 42 },
		});
	});

	it("keeps meters cf does not know", () => {
		const parsed = parseUsageLine(
			line({
				worker: "api",
				meter: "newproduct.widgets",
				quantity: 1,
			})
		);
		expect(parsed.ok && parsed.event.meter).toEqual({
			kind: "unknown",
			name: "newproduct.widgets",
		});
	});

	it.each([
		["not json", "nope"],
		["an array", "[]"],
		[
			"another version",
			JSON.stringify({ v: 2, worker: "a", meter: "kv.reads", quantity: 1 }),
		],
		["no worker", line({ meter: "kv.reads", quantity: 1 })],
		["no meter", line({ worker: "a", quantity: 1 })],
		[
			"a negative quantity",
			line({ worker: "a", meter: "kv.reads", quantity: -1 }),
		],
		[
			"a string quantity",
			line({ worker: "a", meter: "kv.reads", quantity: "1" }),
		],
	])("rejects %s", (_, input) => {
		expect(parseUsageLine(input).ok).toBe(false);
	});
});

describe("METERS", () => {
	it("names each meter's product, operation and unit", () => {
		for (const [meter, spec] of Object.entries(METERS)) {
			expect(meter).toMatch(/^[a-z0-9_]+\.[a-z0-9_]+$/);
			expect(spec.product).not.toBe("");
			expect(spec.operation).not.toBe("");
			expect(spec.unit).not.toBe("");
		}
	});
});

describe("UsageLedger", () => {
	it("totals usage per worker and meter, sorted by worker and product", () => {
		const ledger = new UsageLedger();
		const written = known("durable_objects.sql_rows_written");
		ledger.record({ worker: "chat", meter: written, quantity: 1_500_000 }, 0);
		ledger.record({ worker: "chat", meter: written, quantity: 500_000 }, 0);
		ledger.record(
			{ worker: "api", meter: known("kv.keys_read"), quantity: 10 },
			0
		);

		expect(
			ledger
				.snapshot(0)
				.rows.map((row) => [
					row.worker,
					row.product,
					row.operation,
					row.quantity,
					row.unit,
				])
		).toEqual([
			["api", "KV", "keys read", 10, "keys"],
			["chat", "Durable Objects", "SQLite rows written", 2_000_000, "rows"],
		]);
	});

	it("derives the hourly rate from the recent window only", () => {
		const ledger = new UsageLedger();
		const meter = known("d1.rows_written");
		ledger.record({ worker: "api", meter, quantity: 9_000_000 }, 0);
		ledger.record({ worker: "api", meter, quantity: 1_000 }, RATE_WINDOW_MS);

		const [row] = ledger.snapshot(RATE_WINDOW_MS + 1).rows;

		expect(row?.quantity).toBe(9_001_000);
		// 1,000 rows in the last minute is 60,000 an hour.
		expect(row?.perHour).toBe(60_000);
	});

	it("shows unknown meters by their name, without a unit", () => {
		const ledger = new UsageLedger();
		ledger.record(
			{
				worker: "api",
				meter: { kind: "unknown", name: "new.meter" },
				quantity: 3,
			},
			0
		);
		expect(ledger.snapshot(0).rows[0]).toMatchObject({
			product: "new",
			operation: "meter",
			unit: undefined,
		});
	});
});

describe("renderUsage", () => {
	it("explains an empty session", () => {
		expect(renderUsage(new UsageLedger().snapshot(0))).toMatch(
			/waiting for usage/
		);
	});

	it("frames each Worker's usage, with counts and hourly estimates", () => {
		const ledger = new UsageLedger();
		ledger.record(
			{ worker: "api", meter: known("kv.get"), quantity: 8_000 },
			0
		);
		ledger.record(
			{
				worker: "chat",
				meter: known("durable_objects.sql_rows_written"),
				quantity: 250_000,
			},
			0
		);
		ledger.record(
			{
				worker: "chat",
				meter: known("durable_objects.requests"),
				quantity: 1_000,
			},
			0
		);

		const text = renderUsage(ledger.snapshot(0));
		const lines = text.split("\n");

		// Every line has the same width, so the box closes.
		expect(new Set(lines.map((row) => row.length)).size).toBe(1);
		expect(lines[0]).toMatch(/^╭─ cf dev · usage ─+╮$/);
		const chat = lines.findIndex((row) => row.includes("requests"));
		// A Worker's name and product are not repeated on the rows that follow.
		expect(lines[chat]).toMatch(
			/│ chat\s+Durable Objects\s+requests\s+1,000\s+~60K/
		);
		expect(lines[chat + 1]).toMatch(
			/^│\s+SQLite rows written\s+250,000\s+~15M/
		);
		expect(text).toMatch(/│ api\s+KV\s+get\s+8,000\s/);
	});
});

describe("formatCompact", () => {
	it.each([
		[60_000, "60K"],
		[15_000_000, "15M"],
		[1_234_567, "1.23M"],
		[12, "12"],
	])("formats %d as %s", (value, expected) => {
		expect(formatCompact(value)).toBe(expected);
	});
});

describe("UsageCollector", () => {
	const setup = async () => {
		const directory = mkdtempSync(join(tmpdir(), "cf-usage-"));
		const ledger = new UsageLedger();
		return {
			directory,
			ledger,
			collector: new UsageCollector(directory, ledger),
		};
	};

	it("ignores usage written before the session started", async () => {
		const { directory, ledger, collector } = await setup();
		const file = join(directory, "1.ndjson");
		writeFileSync(
			file,
			`${line({ worker: "old", meter: "kv.reads", quantity: 1 })}\n`
		);

		await collector.start();
		appendFileSync(
			file,
			`${line({ worker: "new", meter: "kv.reads", quantity: 2 })}\n`
		);
		await collector.poll();

		expect(ledger.snapshot(0).rows.map((row) => row.worker)).toEqual(["new"]);
	});

	it("reads every producer file and waits for partial lines", async () => {
		const { directory, ledger, collector } = await setup();
		await collector.start();
		const partial = line({ worker: "b", meter: "r2.class_a", quantity: 5 });
		writeFileSync(
			join(directory, "a.ndjson"),
			`${line({ worker: "a", meter: "kv.writes", quantity: 1 })}\n`
		);
		writeFileSync(join(directory, "b.ndjson"), partial.slice(0, 10));
		writeFileSync(join(directory, "ignored.txt"), "not usage\n");

		await collector.poll();
		expect(ledger.snapshot(0).rows.map((row) => row.worker)).toEqual(["a"]);

		appendFileSync(join(directory, "b.ndjson"), `${partial.slice(10)}\nnope\n`);
		await collector.poll();

		expect(
			ledger
				.snapshot(0)
				.rows.map((row) => row.worker)
				.sort()
		).toEqual(["a", "b"]);
		expect(collector.rejectedLines).toBe(1);
	});

	it("starts over when a producer truncates its file", async () => {
		const { directory, ledger, collector } = await setup();
		await collector.start();
		const file = join(directory, "1.ndjson");
		writeFileSync(
			file,
			`${line({ worker: "a", meter: "kv.reads", quantity: 100 })}\n`
		);
		await collector.poll();
		writeFileSync(
			file,
			`${line({ worker: "a", meter: "kv.reads", quantity: 1 })}\n`
		);
		await collector.poll();

		expect(ledger.snapshot(0).rows[0]?.quantity).toBe(101);
	});
});

describe("startUsageTracking", () => {
	it("prints the final usage once when the session stops", async () => {
		const directory = mkdtempSync(join(tmpdir(), "cf-usage-"));
		const printed: string[] = [];
		const usage = await startUsageTracking({
			env: { CLOUDFLARE_USAGE_PATH: directory },
			print: (text) => printed.push(text),
		});
		expect(usage.env).toEqual({ CLOUDFLARE_USAGE_PATH: directory });

		writeFileSync(
			join(directory, "1.ndjson"),
			`${line({ worker: "api", meter: "kv.put", quantity: 3 })}\n`
		);
		await usage.stop();

		expect(printed).toHaveLength(1);
		expect(printed[0]).toMatch(/api\s+KV\s+put\s+3\s/);
	});

	it("says once that no usage arrived", async () => {
		const printed: string[] = [];
		const usage = await startUsageTracking({
			env: { CLOUDFLARE_USAGE_PATH: mkdtempSync(join(tmpdir(), "cf-usage-")) },
			print: (text) => printed.push(text),
		});
		await usage.stop();

		expect(printed).toEqual([expect.stringMatching(/waiting for usage/)]);
	});
});

describe("parseUsageFlags", () => {
	it("is off without usage flags", () => {
		expect(parseUsageFlags({ usage: false, reportPath: undefined })).toEqual({
			kind: "off",
		});
	});

	it("counts usage with --usage or a report path", () => {
		expect(parseUsageFlags({ usage: true, reportPath: undefined })).toEqual({
			kind: "on",
			reportPath: undefined,
		});
		expect(parseUsageFlags({ usage: false, reportPath: "r.json" })).toEqual({
			kind: "on",
			reportPath: "r.json",
		});
	});
});

describe("buildUsageReport", () => {
	it("reports each Worker's usage, with units and an hourly rate", () => {
		const ledger = new UsageLedger();
		ledger.record(
			{
				worker: "chat",
				meter: known("durable_objects.sql_rows_written"),
				quantity: 3_000,
			},
			0
		);
		ledger.record(
			{ worker: "api", meter: known("workers.requests"), quantity: 10_000 },
			0
		);
		ledger.record(
			{
				worker: "api",
				meter: { kind: "unknown", name: "new.widgets" },
				quantity: 2,
			},
			0
		);

		expect(
			buildUsageReport(ledger.snapshot(0), {
				durationMs: 1_800,
				now: new Date(0),
			})
		).toEqual({
			version: 1,
			generatedAt: "1970-01-01T00:00:00.000Z",
			durationMs: 1_800,
			workers: [
				{
					worker: "api",
					operations: [
						{
							meter: "new.widgets",
							product: "new",
							operation: "widgets",
							unit: null,
							quantity: 2,
							perHour: 4_000,
						},
						{
							meter: "workers.requests",
							product: "Workers",
							operation: "requests",
							unit: "requests",
							quantity: 10_000,
							// 10,000 every 1.8 s.
							perHour: 20_000_000,
						},
					],
				},
				{
					worker: "chat",
					operations: [
						{
							meter: "durable_objects.sql_rows_written",
							product: "Durable Objects",
							operation: "SQLite rows written",
							unit: "rows",
							quantity: 3_000,
							perHour: 6_000_000,
						},
					],
				},
			],
		});
	});

	it("leaves out the hourly rate without a duration", () => {
		const ledger = new UsageLedger();
		ledger.record({ worker: "api", meter: known("kv.get"), quantity: 1 }, 0);
		expect(
			buildUsageReport(ledger.snapshot(0), { durationMs: 0 }).workers[0]
				?.operations[0]?.perHour
		).toBeUndefined();
	});
});
