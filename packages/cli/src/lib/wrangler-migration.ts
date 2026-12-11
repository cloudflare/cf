import { stat } from "node:fs/promises";
import path from "node:path";
import {
	assertCfBuildSupported,
	migrateBundler,
	migrateWranglerConfig,
	type BundlerMigrationOptions,
	type MigrationFollowUp,
	type MigrationResult,
} from "@cloudflare/autoconfig";
import { CliExit } from "./cli-exit.js";
import { success, theme, warning } from "./ui/index.js";

const DEFAULT_CONFIG_FILES = [
	"wrangler.json",
	"wrangler.jsonc",
	"wrangler.toml",
] as const satisfies string[];

type MigrationOutput = "stderr" | "silent";
type MigrationBundler = NonNullable<BundlerMigrationOptions["bundler"]>;

interface RunWranglerMigrationOptions {
	dryRun?: boolean;
	/** Whether to migrate even if the Git worktree is not clean */
	force?: boolean;
	output?: MigrationOutput;
	/** The directory the reported paths are relative to, when it isn't the current one */
	cwd?: string;
}

interface ConfirmMigrationOptions {
	defaultValue: boolean;
	fallbackValue?: boolean;
}

type ConfirmMigration = (
	text: string,
	options: ConfirmMigrationOptions
) => Promise<boolean>;

async function fileExists(filePath: string): Promise<boolean> {
	try {
		return (await stat(filePath)).isFile();
	} catch (error) {
		if (error instanceof Error && "code" in error && error.code === "ENOENT") {
			return false;
		}
		throw error;
	}
}

export async function findWranglerConfig(
	cwd: string
): Promise<string | undefined> {
	const candidates = DEFAULT_CONFIG_FILES.map((fileName) =>
		path.join(cwd, fileName)
	);
	const existingCandidates = (
		await Promise.all(
			candidates.map(async (candidate) => ({
				candidate,
				exists: await fileExists(candidate),
			}))
		)
	)
		.filter(({ exists }) => exists)
		.map(({ candidate }) => candidate);

	const [existingCandidate] = existingCandidates;
	if (existingCandidates.length <= 1) {
		return existingCandidate;
	}
	throw new Error(
		`Multiple Wrangler configs found in ${cwd}. Choose one with cf migrate --wrangler-config <file>.`
	);
}

export async function resolveWranglerConfigPath(
	configPath: string | undefined,
	cwd = process.cwd()
): Promise<string> {
	if (configPath !== undefined) {
		return path.resolve(cwd, configPath);
	}

	const discoveredConfigPath = await findWranglerConfig(cwd);
	if (discoveredConfigPath !== undefined) {
		return discoveredConfigPath;
	}

	throw new Error(
		`No Wrangler config found in ${cwd}. Pass its path with cf migrate --wrangler-config <file>.`
	);
}

export async function detectWranglerMigrationBundler(
	configPath: string
): Promise<MigrationBundler> {
	const { readDeclaredNpmDependencies } =
		await import("../commands/dev/discover.js");
	return readDeclaredNpmDependencies(path.dirname(configPath)).has(
		"@cloudflare/vite-plugin"
	)
		? "vite"
		: "wrangler";
}

function createLogger(output: MigrationOutput): (message: string) => void {
	if (output === "silent") {
		return () => {};
	}
	return console.error;
}

function printFollowUps(
	followUps: readonly MigrationFollowUp[],
	log: (message: string) => void
): void {
	if (followUps.length === 0) {
		return;
	}

	log(`\n${theme.bold("Follow-up work:")}`);
	for (const [index, followUp] of followUps.entries()) {
		const isLast = index === followUps.length - 1;
		const connector = isLast ? "└─" : "├─";
		const severity = followUp.blocking
			? theme.error("[required]")
			: theme.info("[info]");
		const source = followUp.sourcePath
			? `${theme.code(followUp.sourcePath)}: `
			: "";
		log(`${theme.muted(connector)} ${severity} ${source}${followUp.message}`);
		if (followUp.docsUrl) {
			log(
				`${theme.muted(`${isLast ? " " : "│"}  └─`)} ${theme.muted(followUp.docsUrl)}`
			);
		}
	}
}

function printResult(
	result: MigrationResult,
	dryRun: boolean,
	configDirectory: string,
	log: (message: string) => void,
	cwd: string
): void {
	if (result.changedFiles.length > 0) {
		log(
			theme.bold(
				`${dryRun ? "Would update" : "Updated"} ${result.changedFiles.length} file(s):`
			)
		);
		for (const [index, changedFile] of result.changedFiles.entries()) {
			const connector = index === result.changedFiles.length - 1 ? "└─" : "├─";
			const displayPath = path.relative(
				cwd,
				path.resolve(configDirectory, changedFile)
			);
			log(`${theme.muted(connector)} ${theme.code(displayPath)}`);
		}
	}

	printFollowUps(result.followUps, log);

	if (result.status === "needs-intervention") {
		return;
	}

	log(`\n${success(`Migration${dryRun ? " preview" : ""} complete.`)}`);
}

function rethrowWithConfigLocation(error: unknown, cwd: string): never {
	if (error instanceof Error && "location" in error) {
		const { location } = error;
		if (
			typeof location === "object" &&
			location !== null &&
			"file" in location &&
			typeof location.file === "string" &&
			"line" in location &&
			typeof location.line === "number" &&
			"column" in location &&
			typeof location.column === "number"
		) {
			const file = path.relative(cwd, location.file);
			throw new Error(
				`${file}:${location.line}:${location.column + 1}: ${error.message}`,
				{ cause: error }
			);
		}
	}
	throw error;
}

/**
 * Migrate a Wrangler config in four steps: detect the project, migrate its Worker settings to
 * `cloudflare.config.ts`, run project setup, then migrate its build settings for the
 * bundler that setup chose.
 */
export async function runWranglerMigration(
	configPath: string,
	options: RunWranglerMigrationOptions = {}
): Promise<void> {
	const dryRun = options.dryRun ?? false;
	const cwd = options.cwd ?? process.cwd();
	const output = options.output ?? "stderr";
	const log = createLogger(output);
	const projectPath = path.dirname(configPath);
	const { analyzeProject, configureProject } = await import("./autoconfig.js");
	const rethrowParseError = (error: unknown) =>
		rethrowWithConfigLocation(error, cwd);

	// Detected before `cloudflare.config.ts` exists, which would mark the project as set up
	const details = await analyzeProject(projectPath, {
		output,
		wranglerConfigPath: configPath,
	}).catch(rethrowParseError);
	if (details) {
		assertCfBuildSupported(details);
	}
	const settings = await migrateWranglerConfig(configPath, {
		dryRun,
		force: options.force,
	}).catch(rethrowParseError);

	let bundler: MigrationBundler | undefined;
	let outputDir = details?.outputDir;
	// There is nothing to set up when detection finds no framework
	if (details && details.framework?.id !== "static") {
		const summary = await configureProject(details, { dryRun, output });
		// Includes a directory changed at setup's "modify these settings?" prompt
		outputDir = summary.outputDir;
		bundler = summary.buildTool;
	}
	if (bundler === undefined) {
		bundler = await detectWranglerMigrationBundler(configPath);
		log(
			theme.muted(
				bundler === "vite"
					? "Using the Vite bundler because @cloudflare/vite-plugin is declared."
					: "Using the Wrangler bundler because @cloudflare/vite-plugin is not declared."
			)
		);
	}
	const build = await migrateBundler(configPath, {
		bundler,
		dryRun,
		outputDir,
	}).catch(rethrowParseError);

	const result: MigrationResult = {
		...build,
		changedFiles: [
			...new Set([...settings.changedFiles, ...build.changedFiles]),
		],
		followUps: [...settings.followUps, ...build.followUps],
		status: settings.status === "complete" ? build.status : settings.status,
	};
	printResult(result, dryRun, projectPath, log, cwd);
	if (result.status === "needs-intervention") {
		const message = "Migration requires follow-up work.";
		const blockingSteps = result.followUps
			.filter((followUp) => followUp.blocking)
			.map(({ message: step, sourcePath }) =>
				sourcePath ? `${sourcePath}: ${step}` : step
			);
		throw new CliExit(1, {
			diagnostic: [message, ...blockingSteps].join("\n"),
			formatDiagnostic: () => `\n${warning(message)}`,
		});
	}
}

/**
 * Offer to convert a Wrangler config before framework setup. Only projects
 * without a Wrangler config may fall through to framework setup.
 */
export async function maybeMigrateWranglerProject(
	projectPath: string,
	confirmMigration: ConfirmMigration,
	output: MigrationOutput = "stderr",
	dryRun = false,
	cwd = process.cwd()
): Promise<boolean> {
	const configPath = await findWranglerConfig(projectPath);
	if (configPath === undefined) {
		return false;
	}

	const displayPath =
		path.relative(cwd, configPath) || path.basename(configPath);
	const accepted = await confirmMigration(
		`A Wrangler config was found at ${theme.code(displayPath)}. Run cf migrate before continuing?`,
		{
			defaultValue: true,
			fallbackValue: false,
		}
	);
	if (!accepted) {
		throw new Error(
			`cf can't run this project until its Wrangler config is migrated. Run this command again and accept the migration, or run ${theme.code("cf migrate")} first. If migrating the config doesn't work, please open an issue at https://github.com/cloudflare/cf.`
		);
	}

	await runWranglerMigration(configPath, { output, dryRun, cwd });
	return true;
}
