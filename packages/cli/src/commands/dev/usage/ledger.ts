import { meterSpec } from "./meters.js";
import { meterName, type MeterRef, type UsageEvent } from "./usage-event.js";

/** Window used to turn recent usage into an hourly rate. */
export const RATE_WINDOW_MS = 60_000;

export interface LedgerRow {
	worker: string;
	meter: MeterRef;
	product: string;
	operation: string;
	/** Undefined for meters cf does not know. */
	unit: string | undefined;
	quantity: number;
	/** Quantity per hour at the rate seen over the last {@link RATE_WINDOW_MS}. */
	perHour: number;
}

export interface LedgerSnapshot {
	/** Sorted by Worker, product and operation, so rows keep their place. */
	rows: LedgerRow[];
}

interface Entry {
	worker: string;
	meter: MeterRef;
	quantity: number;
	recent: { at: number; quantity: number }[];
}

/** Running usage totals for every Worker reporting into one cf dev session. */
export class UsageLedger {
	readonly #entries = new Map<string, Entry>();
	#version = 0;

	/** Increments on every recorded event, so reporters can skip no-op redraws. */
	get version(): number {
		return this.#version;
	}

	/** Forget everything recorded so far, e.g. usage from warming a server up. */
	reset(): void {
		this.#entries.clear();
		this.#version++;
	}

	record(event: UsageEvent, at: number): void {
		const key = `${event.worker}\0${meterName(event.meter)}`;
		let entry = this.#entries.get(key);
		if (!entry) {
			entry = {
				worker: event.worker,
				meter: event.meter,
				quantity: 0,
				recent: [],
			};
			this.#entries.set(key, entry);
		}
		entry.quantity += event.quantity;
		entry.recent.push({ at, quantity: event.quantity });
		this.#version++;
	}

	snapshot(now: number): LedgerSnapshot {
		const since = now - RATE_WINDOW_MS;
		const rows = [...this.#entries.values()].map((entry) => {
			entry.recent = entry.recent.filter((sample) => sample.at > since);
			const recent = entry.recent.reduce(
				(sum, sample) => sum + sample.quantity,
				0
			);
			return toRow(entry, recent * (3_600_000 / RATE_WINDOW_MS));
		});
		rows.sort(
			(a, b) =>
				a.worker.localeCompare(b.worker) ||
				a.product.localeCompare(b.product) ||
				a.operation.localeCompare(b.operation)
		);
		return { rows };
	}
}

function toRow(entry: Entry, perHour: number): LedgerRow {
	const { worker, meter, quantity } = entry;
	if (meter.kind === "unknown") {
		// Producers name meters `<product>.<operation>`; show both halves.
		const dot = meter.name.indexOf(".");
		return {
			worker,
			meter,
			product: dot > 0 ? meter.name.slice(0, dot) : meter.name,
			operation: dot > 0 ? meter.name.slice(dot + 1) : "",
			unit: undefined,
			quantity,
			perHour,
		};
	}
	const spec = meterSpec(meter.meter);
	return {
		worker,
		meter,
		product: spec.product,
		operation: spec.operation,
		unit: spec.unit,
		quantity,
		perHour,
	};
}
