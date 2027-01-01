/**
 * The usage catalog: what each meter a local dev server reports counts, so
 * cf can name it in the table and the report.
 *
 * Meters count what happened: a call is one call however many keys it
 * touched, and a WebSocket message is a message.
 * A meter not listed here is still shown, by its name.
 */

export interface MeterSpec {
	product: string;
	/** Operation, read after the product name: "D1" + "rows written". */
	operation: string;
	/** Plural unit the quantity counts, e.g. "calls" or "rows". */
	unit: string;
}

export const METERS = {
	"workers.requests": {
		product: "Workers",
		operation: "requests",
		unit: "requests",
	},
	"workers.service_binding_calls": {
		product: "Workers",
		operation: "service binding calls",
		unit: "calls",
	},
	"workers.cpu_ms": { product: "Workers", operation: "CPU ms", unit: "ms" },
	"kv.get": { product: "KV", operation: "get", unit: "calls" },
	"kv.keys_read": { product: "KV", operation: "keys read", unit: "keys" },
	"kv.put": { product: "KV", operation: "put", unit: "calls" },
	"kv.delete": { product: "KV", operation: "delete", unit: "calls" },
	"kv.list": { product: "KV", operation: "list", unit: "calls" },
	"r2.get": { product: "R2", operation: "get", unit: "calls" },
	"r2.head": { product: "R2", operation: "head", unit: "calls" },
	"r2.put": { product: "R2", operation: "put", unit: "calls" },
	"r2.list": { product: "R2", operation: "list", unit: "calls" },
	"r2.delete": { product: "R2", operation: "delete", unit: "calls" },
	"r2.create_multipart_upload": {
		product: "R2",
		operation: "create multipart upload",
		unit: "calls",
	},
	"r2.upload_part": { product: "R2", operation: "upload part", unit: "calls" },
	"r2.complete_multipart_upload": {
		product: "R2",
		operation: "complete multipart upload",
		unit: "calls",
	},
	"r2.abort_multipart_upload": {
		product: "R2",
		operation: "abort multipart upload",
		unit: "calls",
	},
	"d1.rows_read": { product: "D1", operation: "rows read", unit: "rows" },
	"d1.rows_written": { product: "D1", operation: "rows written", unit: "rows" },
	"durable_objects.requests": {
		product: "Durable Objects",
		operation: "requests",
		unit: "requests",
	},
	"durable_objects.websocket_messages": {
		product: "Durable Objects",
		operation: "WebSocket messages",
		unit: "messages",
	},
	"durable_objects.wall_ms": {
		product: "Durable Objects",
		operation: "wall ms",
		unit: "ms",
	},
	"durable_objects.sql_exec": {
		product: "Durable Objects",
		operation: "SQL exec",
		unit: "calls",
	},
	"durable_objects.sql_rows_read": {
		product: "Durable Objects",
		operation: "SQLite rows read",
		unit: "rows",
	},
	"durable_objects.sql_rows_written": {
		product: "Durable Objects",
		operation: "SQLite rows written",
		unit: "rows",
	},
	"durable_objects.storage_get": {
		product: "Durable Objects",
		operation: "storage get",
		unit: "calls",
	},
	"durable_objects.storage_put": {
		product: "Durable Objects",
		operation: "storage put",
		unit: "calls",
	},
	"durable_objects.storage_delete": {
		product: "Durable Objects",
		operation: "storage delete",
		unit: "calls",
	},
	"durable_objects.storage_delete_all": {
		product: "Durable Objects",
		operation: "storage delete all",
		unit: "calls",
	},
	"durable_objects.storage_list": {
		product: "Durable Objects",
		operation: "storage list",
		unit: "calls",
	},
	"queues.send": { product: "Queues", operation: "send", unit: "calls" },
	"queues.messages_delivered": {
		product: "Queues",
		operation: "messages delivered",
		unit: "messages",
	},
} as const satisfies Record<string, MeterSpec>;

export type Meter = keyof typeof METERS;

export function isMeter(value: string): value is Meter {
	return Object.hasOwn(METERS, value);
}

export function meterSpec(meter: Meter): MeterSpec {
	return METERS[meter];
}
