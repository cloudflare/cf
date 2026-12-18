/**
 * Usage-event wire format written by dev-server implementations.
 *
 * When `cf dev --usage` runs, cf sets `CLOUDFLARE_USAGE_PATH` to a
 * directory shared by every cf dev session on the machine. An implementation
 * that supports usage reporting appends newline-delimited JSON to a file it
 * owns in that directory (one file per process, e.g. `<pid>.ndjson`):
 *
 *   {"v":1,"worker":"api","meter":"d1.rows_written","quantity":42}
 *
 * - `meter` names what is counted, from `meters.ts`. Unknown meters are
 *   kept and shown as they are, so a newer producer never breaks an older cf.
 * - `quantity` is a non-negative count in the meter's unit.
 *
 * Implementations should batch (one line per meter per flush) rather than
 * write a line per operation. cf timestamps events when it reads them.
 */
import { isMeter, type Meter } from "./meters.js";

export const USAGE_EVENT_VERSION = 1;

/** A meter from the catalog, or one this cf does not know yet. */
export type MeterRef =
	| { kind: "known"; meter: Meter }
	| { kind: "unknown"; name: string };

export function meterName(meter: MeterRef): string {
	return meter.kind === "known" ? meter.meter : meter.name;
}

export interface UsageEvent {
	worker: string;
	meter: MeterRef;
	quantity: number;
}

export type ParsedUsageLine =
	| { ok: true; event: UsageEvent }
	| { ok: false; reason: string };

export function parseUsageLine(line: string): ParsedUsageLine {
	let value: unknown;
	try {
		value = JSON.parse(line);
	} catch {
		return { ok: false, reason: "not JSON" };
	}
	if (typeof value !== "object" || value === null || Array.isArray(value)) {
		return { ok: false, reason: "not an object" };
	}
	const record = value as Record<string, unknown>;
	if (record.v !== USAGE_EVENT_VERSION) {
		return { ok: false, reason: `unsupported version ${String(record.v)}` };
	}
	const { worker, meter, quantity } = record;
	if (typeof worker !== "string" || worker === "") {
		return { ok: false, reason: "missing worker" };
	}
	if (typeof meter !== "string" || meter === "") {
		return { ok: false, reason: "missing meter" };
	}
	if (
		typeof quantity !== "number" ||
		!Number.isFinite(quantity) ||
		quantity < 0
	) {
		return { ok: false, reason: "quantity must be a non-negative number" };
	}
	return {
		ok: true,
		event: {
			worker,
			meter: isMeter(meter)
				? { kind: "known", meter }
				: { kind: "unknown", name: meter },
			quantity,
		},
	};
}
