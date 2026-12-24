/**
 * The usage report: the usage of one `cf dev` session, for agents and
 * scripts rather than people.
 *
 * It holds what happened, counted: see `meters.ts`.
 *
 * The shape is versioned; add fields freely, but bump `version` before
 * renaming or removing one.
 */
import { rename, writeFile } from "node:fs/promises";
import { meterName } from "./usage-event.js";
import type { LedgerRow, LedgerSnapshot } from "./ledger.js";

export const USAGE_REPORT_VERSION = 1;

export interface ReportOperation {
	/** Meter name, e.g. `durable_objects.sql_rows_written`. */
	meter: string;
	product: string;
	operation: string;
	/** What `quantity` counts, e.g. "rows". Null for meters cf does not know. */
	unit: string | null;
	quantity: number;
	/** Quantity per hour if the measured activity ran back to back. */
	perHour?: number;
}

export interface ReportWorker {
	worker: string;
	operations: ReportOperation[];
}

export interface UsageReport {
	version: typeof USAGE_REPORT_VERSION;
	generatedAt: string;
	/** Wall time the usage was collected over. */
	durationMs: number;
	workers: ReportWorker[];
}

export interface ReportContext {
	/** Wall time the usage was collected over. */
	durationMs: number;
	now?: Date;
}

export function buildUsageReport(
	snapshot: LedgerSnapshot,
	context: ReportContext
): UsageReport {
	const { durationMs } = context;
	const workers = new Map<string, ReportWorker>();
	for (const row of snapshot.rows) {
		let worker = workers.get(row.worker);
		if (!worker) {
			worker = { worker: row.worker, operations: [] };
			workers.set(row.worker, worker);
		}
		worker.operations.push(toOperation(row, durationMs));
	}
	return {
		version: USAGE_REPORT_VERSION,
		generatedAt: (context.now ?? new Date()).toISOString(),
		durationMs: Math.round(durationMs),
		// Snapshot rows are sorted by Worker, then product and operation.
		workers: [...workers.values()],
	};
}

function toOperation(row: LedgerRow, durationMs: number): ReportOperation {
	const hours = durationMs / 3_600_000;
	return {
		meter: meterName(row.meter),
		product: row.product,
		operation: row.operation,
		unit: row.unit ?? null,
		quantity: clean(row.quantity),
		...(hours > 0 ? { perHour: clean(row.quantity / hours) } : {}),
	};
}

/** Drop floating-point noise (0.30000000000000004) from quantities. */
function clean(value: number): number {
	return Number(value.toPrecision(12));
}

/** Write the report so readers never see a half-written file. */
export async function writeUsageReport(
	path: string,
	report: UsageReport
): Promise<void> {
	const temporary = `${path}.${process.pid}.tmp`;
	await writeFile(temporary, `${JSON.stringify(report, null, 2)}\n`);
	await rename(temporary, path);
}
