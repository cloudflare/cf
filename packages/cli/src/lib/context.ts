/**
 * Runtime context resolution.
 *
 * Account ID priority:
 *   1. Temporary preview account when --temporary-account is requested
 *   2. CLOUDFLARE_ACCOUNT_ID environment variable
 *   3. account settings from cloudflare.config.ts's default export
 *   4. workers-auth account selection retained for this invocation
 *   5. Interactive account picker / single-account auto-select
 *
 * Sources 2–4 are offline (`resolveAccountIdSilent`); only
 * `getAccountId` can provision, enumerate accounts, or ask.
 *
 * Zone priority:
 *   1. --zone / -z CLI flag
 *   2. CLOUDFLARE_ZONE_ID environment variable
 */
import { getCloudflareDotEnvFile } from "./dotenv.js";
import {
	CLOUDFLARE_CONFIG_FILENAME,
	getLoadedProjectSettings,
	loadProjectSettings,
	loadProjectWorkerName,
} from "./project-settings.js";
import { isId } from "./resolve.js";
import type { Cloudflare } from "./auth.js";

export type ContextSourceType = "flag" | "env" | "settings";

export interface ContextSource {
	value: string;
	source: ContextSourceType;
	path?: string;
	name?: string;
}

export type ContextKey = "accountId" | "zone" | "complianceRegion";

function resolveValue(
	envVar: string,
	flagValue?: string
): ContextSource | undefined {
	if (flagValue) {
		return { value: flagValue, source: "flag" };
	}

	const envValue = process.env[envVar];
	if (envValue) {
		return { value: envValue, source: "env" };
	}

	return undefined;
}

async function resolveAccountId(
	options: { isPreview?: boolean; skipProjectSettings?: boolean } = {}
): Promise<ContextSource | undefined> {
	const envValue = process.env.CLOUDFLARE_ACCOUNT_ID;
	if (envValue) {
		return { value: envValue, source: "env" };
	}
	if (options.skipProjectSettings) {
		// Build Output consumers already have evaluated settings.
		return undefined;
	}

	const preloadedProjectSettings = getLoadedProjectSettings(undefined, options);
	const projectSettings =
		preloadedProjectSettings === undefined
			? await loadProjectSettings(undefined, options)
			: preloadedProjectSettings;
	if (projectSettings?.settings.accountId) {
		return {
			value: projectSettings.settings.accountId,
			source: "settings",
			path: projectSettings.path,
		};
	}

	return undefined;
}

/**
 * Resolve account ID without triggering interactive prompts, network calls,
 * or stderr announcements. Reads env → cloudflare.config.ts settings → the
 * profile's selection for this invocation, and returns `undefined` rather than
 * prompting or looking for accounts when none of those is set.
 */
export async function resolveAccountIdSilent(): Promise<string | undefined> {
	// Lazily imported for the same dependency-cycle reason as getAccountId.
	const { getActiveAccountId, isTemporaryAccountRequested } =
		await import("./oauth/index.js");
	// Configured accounts don't apply to a temporary account, and provisioning
	// one is not silent.
	if (isTemporaryAccountRequested()) {
		return undefined;
	}
	const result = await resolveAccountId();
	if (result) {
		return result.value;
	}
	// The selection retained for this auth instance costs nothing to read: no
	// request, prompt, or filesystem access.
	try {
		return getActiveAccountId();
	} catch {
		return undefined;
	}
}

/** The account in a dry run's URL when none is configured. */
export const DRY_RUN_ACCOUNT_ID = "<account-id>";

/**
 * Get account ID with priority resolution (temporary account → env → settings
 * → interactive picker / single-account auto-select).
 *
 * @throws Error if no account ID is found
 */
export async function getAccountId(options?: {
	isPreview?: boolean;
	skipProjectSettings?: boolean;
	complianceRegion?: ComplianceRegion;
	/** A dry run neither provisions nor selects an account: it needs no credentials. */
	dryRun?: boolean;
}): Promise<string> {
	if (options?.dryRun === true) {
		return (await resolveAccountIdSilent()) ?? DRY_RUN_ACCOUNT_ID;
	}
	// oauth/index also consumes compliance context. Import it lazily after this
	// module has initialised to avoid a static context ↔ OAuth dependency cycle.
	const {
		getOrSelectAccountId,
		isTemporaryAccountRequested,
		requireTemporaryAccount,
	} = await import("./oauth/index.js");
	if (isTemporaryAccountRequested()) {
		return (await requireTemporaryAccount(options)).accountId;
	}

	const result = await resolveAccountId(options);

	if (result) {
		announceAccount(result.value, getSourceDescription(result, "accountId"));
	}

	return getOrSelectAccountId(result?.value, options);
}

/**
 * Print a short "Using account X (source)" line to stderr so users can see
 * which account a command is targeting. Debug-level — only shown when
 * DEBUG is set (matches the project's existing pattern in errors.ts).
 */
function announceAccount(accountId: string, source: string): void {
	if (!process.env.DEBUG) {
		return;
	}
	const truncated =
		accountId.length > 12 ? accountId.slice(0, 12) + "…" : accountId;
	process.stderr.write(`Using account: ${truncated} (${source})\n`);
}

/** Get zone ID, resolving a name to an ID if needed. */
export async function getZoneId(
	argv?: { zone?: string; zoneId?: string },
	client?: Cloudflare,
	options?: {
		quiet?: boolean;
		/** Resolving a zone name is a request; a dry run shows the name instead. */
		dryRun?: boolean;
	}
): Promise<string> {
	if (options?.dryRun === true) {
		client = undefined;
	}
	if (argv?.zoneId) {
		return resolveZoneValue(argv.zoneId, client);
	}

	const result = resolveValue("CLOUDFLARE_ZONE_ID", argv?.zone);

	if (result) {
		if (!options?.quiet && result.source !== "flag") {
			const sourceDesc = getSourceDescription(result);
			console.error(`Using zone: ${result.value} (from ${sourceDesc})`);
		}
		return resolveZoneValue(result.value, client);
	}

	throw new Error(
		`No zone specified.

Please provide one of the following:
  1. Zone as a positional argument: cf dns records list <zone>
  2. --zone flag (or -z): cf dns records list --zone example.com
  3. CLOUDFLARE_ZONE_ID environment variable`
	);
}

/** Resolve a zone value (name or ID) to an ID. */
async function resolveZoneValue(
	value: string,
	client?: Cloudflare
): Promise<string> {
	if (isId(value)) {
		return value;
	}

	if (!client) {
		return value;
	}

	const { resolveZoneId } = await import("./resolve.js");
	const accountId = await getAccountId();
	return resolveZoneId(client, accountId, value);
}

/**
 * Get the Worker name. Called by generated commands under `cf workers *`.
 *
 * Priority:
 *   1. --worker flag (yargs also aliases `--script-name` / `--worker-id`)
 *   2. `worker.name` from the nearest cloudflare.config.ts, evaluated with the
 *      current `--mode`
 *
 * @throws Error if no Worker name is found
 */
export async function getWorkerName(argv?: {
	scriptName?: string;
	quiet?: boolean;
}): Promise<string> {
	if (argv?.scriptName) {
		return argv.scriptName;
	}
	const project = await loadProjectWorkerName();
	if (project) {
		if (!argv?.quiet) {
			console.error(
				`Using Worker: ${project.name} (from ${CLOUDFLARE_CONFIG_FILENAME})`
			);
		}
		return project.name;
	}
	throw new Error(
		`Required Worker name missing. Please specify the Worker name with \`--worker <name>\`, or run \`cf\` inside a project whose ${CLOUDFLARE_CONFIG_FILENAME} defines \`worker.name\`.`
	);
}

const VALID_COMPLIANCE_REGIONS = ["public", "fedramp_high"] as const;

export type ComplianceRegion = (typeof VALID_COMPLIANCE_REGIONS)[number];

/**
 * Get the compliance region in the representation consumed by
 * workers-auth/workers-utils, defaulting to public. cloudflare.config.ts uses
 * `fedramp-high`, which is converted once at this boundary.
 */
export async function getComplianceRegion(
	options: { isPreview?: boolean } = {}
): Promise<ComplianceRegion> {
	const envRegion = getComplianceRegionFromEnv();
	if (envRegion) {
		return envRegion;
	}

	const preloadedProjectSettings = getLoadedProjectSettings(undefined, options);
	const projectSettings =
		preloadedProjectSettings === undefined
			? await loadProjectSettings(undefined, options)
			: preloadedProjectSettings;
	return (
		normalizeComplianceRegion(
			projectSettings?.settings.complianceRegion,
			"cloudflare.config.ts"
		) ?? "public"
	);
}

/** Read `CLOUDFLARE_COMPLIANCE_REGION`, accepting `fedramp-high` or `fedramp_high`. */
export function getComplianceRegionFromEnv(): ComplianceRegion | undefined {
	const file = getCloudflareDotEnvFile("CLOUDFLARE_COMPLIANCE_REGION");
	return normalizeComplianceRegion(
		process.env.CLOUDFLARE_COMPLIANCE_REGION,
		file === undefined
			? "CLOUDFLARE_COMPLIANCE_REGION"
			: `CLOUDFLARE_COMPLIANCE_REGION in ${file}`
	);
}

function normalizeComplianceRegion(
	value: string | undefined,
	source: string
): ComplianceRegion | undefined {
	switch (value) {
		case "fedramp-high":
			// cloudflare.config.ts uses `fedramp-high`, while workers-auth and
			// workers-utils consume the legacy `fedramp_high` representation.
			return "fedramp_high";
		case "fedramp_high":
		case "public":
		case undefined:
			return value;
		default:
			throw new Error(
				`Invalid compliance region "${value}" from ${source}. Valid values are: ${VALID_COMPLIANCE_REGIONS.join(", ")}`
			);
	}
}

function getSourceDescription(
	source: ContextSource,
	key: ContextKey = "zone"
): string {
	switch (source.source) {
		case "flag":
			return key === "zone" ? "--zone flag" : "(flag)";
		case "env": {
			const envVarNames: Record<typeof key, string> = {
				accountId: "CLOUDFLARE_ACCOUNT_ID",
				zone: "CLOUDFLARE_ZONE_ID",
				complianceRegion: "CLOUDFLARE_COMPLIANCE_REGION",
			};
			return envVarNames[key];
		}
		case "settings":
			return "cloudflare.config.ts";
	}
}
