import { mkdir, open, readdir, stat, unlink } from "node:fs/promises";
import { join, resolve } from "node:path";
import { getCfConfigPath } from "@cloudflare/workers-auth/cf";
import { parseUsageLine } from "./usage-event.js";
import type { UsageLedger } from "./ledger.js";

export const CLOUDFLARE_USAGE_PATH = "CLOUDFLARE_USAGE_PATH";

/** Producer files untouched for this long belong to sessions long gone. */
const STALE_FILE_MS = 24 * 60 * 60 * 1000;

/**
 * Resolve the usage directory shared by every cf dev session on the machine,
 * so one `cf dev --usage` sees every Worker reporting into it.
 */
export function getUsagePath(env: NodeJS.ProcessEnv = process.env): string {
	const configured = env[CLOUDFLARE_USAGE_PATH];
	return configured === undefined || configured === ""
		? resolve(getCfConfigPath(), "usage")
		: resolve(configured);
}

interface FileCursor {
	offset: number;
	/** Bytes after the last newline: a line the producer is still writing. */
	partial: string;
}

/**
 * Follows the `*.ndjson` files producers append to and feeds parsed events
 * into a ledger. Polling (rather than fs.watch) keeps behaviour identical on
 * Windows, macOS and Linux; callers drive `poll()` on their own schedule.
 */
export class UsageCollector {
	readonly #cursors = new Map<string, FileCursor>();
	#rejectedLines = 0;

	constructor(
		readonly directory: string,
		private readonly ledger: UsageLedger,
		private readonly clock: () => number = Date.now
	) {}

	get rejectedLines(): number {
		return this.#rejectedLines;
	}

	/**
	 * Prepare the directory and skip what is already in it: usage written
	 * before this session started is not this session's usage.
	 */
	async start(): Promise<void> {
		await mkdir(this.directory, { recursive: true });
		for (const file of await this.#files()) {
			const info = await stat(file).catch(() => undefined);
			if (!info) {
				continue;
			}
			if (this.clock() - info.mtimeMs > STALE_FILE_MS) {
				await unlink(file).catch(() => undefined);
				continue;
			}
			this.#cursors.set(file, { offset: info.size, partial: "" });
		}
	}

	async poll(): Promise<void> {
		for (const file of await this.#files()) {
			await this.#drain(file);
		}
	}

	async #files(): Promise<string[]> {
		const names = await readdir(this.directory).catch(() => []);
		return names
			.filter((name) => name.endsWith(".ndjson"))
			.map((name) => join(this.directory, name));
	}

	async #drain(file: string): Promise<void> {
		const cursor = this.#cursors.get(file) ?? { offset: 0, partial: "" };
		this.#cursors.set(file, cursor);

		const handle = await open(file, "r").catch(() => undefined);
		if (!handle) {
			return;
		}
		try {
			const { size } = await handle.stat();
			if (size < cursor.offset) {
				// Truncated or replaced by its producer: start over.
				cursor.offset = 0;
				cursor.partial = "";
			}
			if (size === cursor.offset) {
				return;
			}
			const buffer = Buffer.alloc(size - cursor.offset);
			const { bytesRead } = await handle.read(
				buffer,
				0,
				buffer.length,
				cursor.offset
			);
			cursor.offset += bytesRead;
			const lines = (
				cursor.partial + buffer.subarray(0, bytesRead).toString("utf8")
			).split("\n");
			cursor.partial = lines.pop() ?? "";
			const at = this.clock();
			for (const line of lines) {
				this.#ingest(line, at);
			}
		} finally {
			await handle.close();
		}
	}

	#ingest(line: string, at: number): void {
		const trimmed = line.trim();
		if (trimmed === "") {
			return;
		}
		const parsed = parseUsageLine(trimmed);
		if (parsed.ok) {
			this.ledger.record(parsed.event, at);
		} else {
			this.#rejectedLines++;
		}
	}
}
