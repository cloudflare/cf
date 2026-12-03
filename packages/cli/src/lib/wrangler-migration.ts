import { stat } from "node:fs/promises";
import path from "node:path";
import { CliExit } from "./cli-exit.js";
import { success, theme, warning } from "./ui/index.js";
import type {
	AutoConfigDetails,
	AutoConfigSummary,
	BundlerMigrationOptions,
	MigrationFollowUp,
	MigrationResult,
} from "@cloudflare/autoconfig";

const DEFAULT_CONFIG_FILES = [
	"wrangler.json",
	"wrangler.jsonc",
	"wrangler.toml",
] as const satisfies string[];

type MigrationOutput = "stderr" | "silent";
type MigrationBundler = NonNullable<BundlerMigrationOptions["bundler"]>;

interface SetUpProjectOptions extends BundlerMigrationOptions {
	output?: MigrationOutput;
}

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
		`Multiple Wrangler configs found in ${cwd}. Pass the exact path to cf migrate, or continue using Wrangler with your chosen config.`
	);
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
	log: (message: string) => void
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
				process.cwd(),
				path.resolve(configDirectory, changedFile)
			);
			log(`${theme.muted(connector)} ${theme.code(displayPath)}`);
		}
	}

	printFollowUps(result.followUps, log);

	if (result.status === "needs-intervention") {
		log(`\n${warning("Migration requires follow-up work.")}`);
		return;
	}

	log(`\n${success(`Migration${dryRun ? " preview" : ""} complete.`)}`);
}

function getBundlerName(bundler: MigrationBundler): string {
	return bundler === "vite" ? "Vite" : "Wrangler";
}

/**
 * Sets up a detected project for cf, then reports the files and follow-ups of the Wrangler
 * config migration that setup runs in the same pass. `cf migrate` and the commands that set up
 * a project before building share it, so they behave the same.
 *
 * @param details The detected project, not yet set up for cf
 * @param options The fallback bundler, dry-run and install choices, and where to print
 * @returns The setup summary
 * @throws {CliExit} With code 1 when the migration needs follow-up work
 */
export async function setUpProject(
	details: AutoConfigDetails,
	options: SetUpProjectOptions = {}
): Promise<AutoConfigSummary> {
	const dryRun = options.dryRun ?? false;
	const output = options.output ?? "stderr";
	const log = createLogger(output);
	const { configureProject } = await import("./autoconfig.js");

	const summary = await configureProject(details, {
		dryRun,
		output,
		bundler: options.bundler,
		enableTargetCliInstallation: options.installDependencies,
	});
	const { buildTool } = summary;
	if (
		options.bundler !== undefined &&
		buildTool !== undefined &&
		options.bundler !== buildTool
	) {
		log(
			warning(
				`Ignoring --bundler ${options.bundler}: ${details.framework ? `${details.framework.name} projects require` : "this project requires"} the ${getBundlerName(buildTool)} bundler.`
			)
		);
	}
	const result = summary.wranglerMigration;
	if (result !== undefined) {
		printResult(result, dryRun, details.projectPath, log);
		if (result.status === "needs-intervention") {
			throw new CliExit(1);
		}
	}
	return summary;
}
