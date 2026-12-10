import path from "node:path";
import { loadEnv } from "@cloudflare/workers-utils/local-env";
import { DEPENDENCIES_INSTRUMENTATION_ENV_VAR } from "./dependencies-instrumentation.js";

interface CloudflareDotEnvOptions {
	mode?: string;
	local?: boolean;
}

const CLOUDFLARE_DOTENV_VARIABLES = new Set([
	"CLOUDFLARE_ACCESS_CLIENT_ID",
	"CLOUDFLARE_ACCESS_CLIENT_SECRET",
	"CLOUDFLARE_ACCOUNT_ID",
	"CLOUDFLARE_API_TOKEN",
	"CLOUDFLARE_COMPLIANCE_REGION",
	DEPENDENCIES_INSTRUMENTATION_ENV_VAR,
	"CLOUDFLARE_ZONE_ID",
	// TODO: Remove once cf has a CLOUDFLARE_ replacement for selecting the
	// API environment.
	"WRANGLER_API_ENVIRONMENT",
]);

function isSupportedCloudflareDotEnvVariable(name: string): boolean {
	return CLOUDFLARE_DOTENV_VARIABLES.has(name);
}

// process.env can't say where a value came from, so remember the file for
// messages that name it.
const appliedFiles = new Map<string, { path: string; value: string }>();

/**
 * The dotenv file that supplied a currently applied value, relative to the
 * working directory, if any.
 */
export function getCloudflareDotEnvFile(name: string): string | undefined {
	const applied = appliedFiles.get(name);
	return applied !== undefined && process.env[name] === applied.value
		? path.relative(process.cwd(), applied.path)
		: undefined;
}

/**
 * Temporarily apply supported file-sourced values to process.env.
 *
 * Existing process values retain loadEnv's higher precedence. The returned
 * callback removes the file values added by this invocation.
 */
export async function applyCloudflareDotEnv(
	options: CloudflareDotEnvOptions = {}
): Promise<() => void> {
	if (options.local) {
		return () => {};
	}

	const loaded = await loadEnv(process.cwd(), options.mode);
	const applied: string[] = [];

	for (const [name, value] of Object.entries(loaded.values)) {
		const source = loaded.sources[name];
		if (!isSupportedCloudflareDotEnvVariable(name) || source?.type !== "file") {
			continue;
		}
		process.env[name] = value;
		appliedFiles.set(name, { path: source.path, value });
		applied.push(name);
	}

	return () => {
		for (const name of applied) {
			delete process.env[name];
			appliedFiles.delete(name);
		}
	};
}

/** Run a callback with Cloudflare dotenv values applied. */
export async function withCloudflareDotEnv<T>(
	options: CloudflareDotEnvOptions,
	callback: () => T | Promise<T>
): Promise<T> {
	const restore = await applyCloudflareDotEnv(options);
	try {
		return await callback();
	} finally {
		restore();
	}
}

// These commands either own dotenv loading, launch a child process that should
// not inherit the values, or apply them themselves after delegation.
const GLOBAL_DOTENV_EXCLUSIONS = new Set([
	"access curl",
	"access login",
	"access rdp",
	"access smb",
	"access ssh",
	"access ssh-config",
	"access ssh-gen",
	"access tcp",
	"access token",
	"build",
	"dev",
	"docs",
	"docs search",
	"init",
	"migrate",
	"self-update",
	"self-upgrade",
	"tunnels diag",
	"tunnels login",
	"tunnels quick-start",
	"tunnels ready",
	"tunnels tail",
	"update",
	"workers check",
	"workers types",
	"deploy",
	"previews deploy",
	"tunnels run",
	"workers triggers deploy",
	"workers versions create",
]);

/** Whether cf may temporarily load local dotenv values for this command. */
export function shouldApplyCloudflareDotEnv(
	command: string,
	isLocal: boolean
): boolean {
	return !isLocal && !GLOBAL_DOTENV_EXCLUSIONS.has(command);
}
