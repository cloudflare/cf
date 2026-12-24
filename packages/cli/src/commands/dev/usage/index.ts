/**
 * `cf dev --usage`: count what the Workers in local dev servers do: requests,
 * binding calls, rows and keys.
 *
 * cf runs no Workers itself, so the counts come from the dev-server
 * implementations through the file protocol in `usage-event.ts`. cf owns the
 * usage catalog (`meters.ts`), aggregation, the table, and
 * `usage_report.json` (`report.ts`), so every implementation reports the same
 * way and agents get one feedback loop on what their code uses before it is
 * deployed.
 */
import {
	CLOUDFLARE_USAGE_PATH,
	getUsagePath,
	UsageCollector,
} from "./collector.js";
import { UsageLedger } from "./ledger.js";
import { buildUsageReport, writeUsageReport } from "./report.js";
import { renderUsage } from "./table.js";

const POLL_INTERVAL_MS = 1_000;
const REPORT_INTERVAL_MS = 10_000;

export interface UsageTracker {
	/** Environment the dev server needs to report usage. */
	env: Record<string, string>;
	/** Stop following usage, print the final table, and write the report. */
	stop(): Promise<void>;
}

export interface UsageTrackerOptions {
	env?: NodeJS.ProcessEnv;
	print?: (text: string) => void;
	/** Where to write the usage report on stop, if anywhere. */
	reportPath?: string;
}

export async function startUsageTracking(
	options: UsageTrackerOptions = {}
): Promise<UsageTracker> {
	const print = options.print ?? ((text: string) => console.error(text));
	const directory = getUsagePath(options.env);
	const ledger = new UsageLedger();
	const collector = new UsageCollector(directory, ledger);
	await collector.start();
	const since = Date.now();

	let reportedVersion = ledger.version;
	let reported = false;
	const printTable = () => {
		reported = true;
		reportedVersion = ledger.version;
		print(renderUsage(ledger.snapshot(Date.now())));
	};

	// Polls are chained rather than overlapped so a slow disk cannot pile up
	// concurrent reads of the same file.
	let polling: Promise<void> = Promise.resolve();
	const poll = () => {
		polling = polling.then(() => collector.poll()).catch(() => undefined);
		return polling;
	};
	const pollTimer = setInterval(() => void poll(), POLL_INTERVAL_MS);
	const reportTimer = setInterval(() => {
		if (ledger.version !== reportedVersion) {
			printTable();
		}
	}, REPORT_INTERVAL_MS);
	// The dev server's lifetime, not these timers, decides when cf exits.
	pollTimer.unref();
	reportTimer.unref();

	return {
		env: { [CLOUDFLARE_USAGE_PATH]: directory },
		async stop() {
			clearInterval(pollTimer);
			clearInterval(reportTimer);
			await poll();
			// Repeat the last table only if it changed; with no usage at all,
			// still say so once.
			if (!reported || ledger.version !== reportedVersion) {
				printTable();
			}
			if (options.reportPath !== undefined) {
				const now = Date.now();
				await writeUsageReport(
					options.reportPath,
					buildUsageReport(ledger.snapshot(now), { durationMs: now - since })
				);
				print(`Wrote the usage report to ${options.reportPath}`);
			}
		},
	};
}
