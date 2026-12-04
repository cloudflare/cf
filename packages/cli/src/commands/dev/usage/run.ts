/**
 * Runs a dev server while counting its usage (`--usage`), and writes the
 * usage as JSON when it stops (`--usage-report`).
 */
import { startUsageTracking } from "./index.js";

export type UsageRequest =
	| { kind: "off" }
	| { kind: "on"; reportPath: string | undefined };

export interface UsageFlags {
	usage: boolean;
	reportPath: string | undefined;
}

export function parseUsageFlags(flags: UsageFlags): UsageRequest {
	if (flags.usage || flags.reportPath !== undefined) {
		return { kind: "on", reportPath: flags.reportPath };
	}
	return { kind: "off" };
}

export interface DevServerResult {
	exitCode: number;
	signal?: NodeJS.Signals;
}

/** Starts the dev server with the given extra environment. */
export type StartDevServer = (
	env: Record<string, string>
) => Promise<DevServerResult>;

export async function runWithUsage(
	request: UsageRequest,
	start: StartDevServer
): Promise<DevServerResult> {
	if (request.kind === "off") {
		return start({});
	}
	const usage = await startUsageTracking({ reportPath: request.reportPath });
	try {
		return await start(usage.env);
	} finally {
		await usage.stop();
	}
}
