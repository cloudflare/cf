import { setTimeout as sleep } from "node:timers/promises";
import yargs from "yargs";
import { hideBin } from "yargs/helpers";
// Generated commands (each entry is a lazy CommandModule shell — the
// actual product/group/leaf modules are dynamically imported on demand
// when yargs navigates into the command).
import { generatedCommands } from "./commands/_generated/index.js";
import { appendApiSchemaHelp } from "./commands/api-schema-help.js";
import {
	rootCommandName,
	rootHandWrittenCommands,
} from "./commands/hand-written.js";
import { loadableRootCommands } from "./commands/root-commands.js";
import { detectAgentContext } from "./lib/agent-context.js";
import { hasQuietFlag } from "./lib/args.js";
import { commandAuth } from "./lib/auth-source.js";
import { CliExit } from "./lib/cli-exit.js";
import {
	applyCloudflareDotEnv,
	shouldApplyCloudflareDotEnv,
} from "./lib/dotenv.js";
import { handleError, writeJsonError } from "./lib/errors.js";
import {
	commandOptions,
	configureFileOptions,
	fileOptionToken,
} from "./lib/file-options.js";
import {
	BUILTIN_OPTIONS,
	GLOBAL_OPTIONS,
	GLOBAL_OPTION_NAMES,
} from "./lib/global-options.js";
import { withHandWrittenDryRun } from "./lib/hand-written-dry-run.js";
import { isAgenticOrNonInteractive } from "./lib/interactive.js";
import { lazyCommand, type LazyCommandImporter } from "./lib/lazy-command.js";
import { disposeLocalRuntime } from "./lib/local.js";
import { setProjectConfigMode } from "./lib/project-settings.js";
import { openSession, printActiveProfileLine } from "./lib/session.js";
import {
	allTelemetryDispatchesSettled,
	beginTelemetryRun,
	wasCommandReported,
} from "./lib/telemetry/lifecycle.js";
import { renderPromptIntro } from "./lib/ui/banner.js";
import { theme } from "./lib/ui/index.js";
import { VERSION as version } from "./version.js";
import type { UnknownCommandHint } from "./lib/command-suggestions.js";
import type * as TelemetryModule from "./lib/telemetry/index.js";
import type {
	CommandResolutionFailure,
	CommandResolutionFailureKind,
} from "./lib/telemetry/types.js";
import type { UpdateNotice } from "./lib/update-check.js";
import type { Options } from "yargs";

export { CliExit } from "./lib/cli-exit.js";

function globalOptionNames(name: string, option: Options): string[] {
	const alias = option.alias;
	return [
		name,
		...(Array.isArray(alias) ? alias : alias === undefined ? [] : [alias]),
	];
}

function flagToken(name: string): string {
	return name.length === 1 ? `-${name}` : `--${name}`;
}

const ROOT_OPTION_NAMES = new Set(GLOBAL_OPTION_NAMES);

const GLOBAL_FLAGS_LIST = Object.entries<Options>({
	...GLOBAL_OPTIONS,
	...BUILTIN_OPTIONS,
})
	.filter(([, option]) => !option.hidden)
	.map(
		([name, option]) =>
			`  ${globalOptionNames(name, option)
				.sort((left, right) => left.length - right.length)
				.map(flagToken)
				.join(", ")}`
	)
	.join("\n");

function globalFlagTakesValue(arg: string, nextArg?: string): boolean {
	return Object.entries<Options>(GLOBAL_OPTIONS).some(([name, option]) => {
		if (
			option.type === "boolean" &&
			nextArg !== "true" &&
			nextArg !== "false"
		) {
			return false;
		}
		return globalOptionNames(name, option).some(
			(flag) => arg === flagToken(flag)
		);
	});
}

/**
 * Hand-written commands. Lazy-loaded for the same reason the generated
 * tree is lazy-loaded: keep `cf --help`, splash, version, and any
 * single-command path from pulling in OAuth, config readers, MCP-tool
 * metadata, etc. The `describe` string is supplied eagerly so help
 * output works without dynamically importing the underlying module.
 */
const handWrittenRoots = loadableRootCommands().map((command) =>
	withHandWrittenDryRun(
		lazyCommand(
			command.command,
			command.describe,
			command.load as LazyCommandImporter,
			command.telemetry
		),
		command.dryRun
	)
);

const HAND_WRITTEN_ROOTS = new Set(
	rootHandWrittenCommands().map(rootCommandName)
);

const AGENT_DISCOVERY_HELP = [
	"=== STOP: AGENT COMMAND DISCOVERY ===",
	"AGENTS: Do not explore commands by chaining nested --help calls.",
	"Your first port of call and the best way to discover commands is:",
	"AGENTS: Keep cf cli search and cf docs search queries anonymous; describe the action and resource type only.",
	"Never include names, email addresses, domains, account or resource IDs, tokens, or other identifying values.",
	'  cf cli search "<describe the task you want to accomplish>"',
	"It returns five compact JSON matches with short descriptions. Pick the best match instead of repeating similar searches.",
	"Run `<discovered command> --help` for detailed command help.",
	"For API request details, replace the result's leading `cf` with `cf schema`.",
	'For Cloudflare documentation, guides, and examples, use cf docs search "<question>".',
	"It returns ranked JSON results. Fetch a result's URL with Accept: text/markdown to read the full page.",
	"=== END AGENT COMMAND DISCOVERY ===",
].join("\n");

function prependAgentDiscoveryHelp(help: string): string {
	return detectAgentContext().isAgentic
		? `${AGENT_DISCOVERY_HELP}\n${help}`
		: help;
}

function decorateHelp(help: string, command: string | undefined): string {
	if (command === undefined) {
		help +=
			"\n\nAppend :file to a long option name to read its value from a UTF-8 file\n(e.g. --body:file request.json). String values keep trailing newlines.\nOptions already taking paths and --help, --version, and --quiet are unchanged.";
	}
	return prependAgentDiscoveryHelp(appendApiSchemaHelp(help, command));
}

/**
 * Print a one-line hint about shell completions on the first TTY run.
 *
 * Persists `completions.prompted: true` in cf's global state before
 * printing, so a state file cf cannot write suppresses the hint rather
 * than repeating it on every run. Suppressed when stderr isn't a TTY,
 * in CI, when `--quiet` is set, the user is running `cf complete`, or
 * they've already been hinted. Modelled after `gh` / `git`.
 */
async function maybeShowCompletionsHint(quiet = false): Promise<void> {
	if (!process.stderr.isTTY) {
		return;
	}
	if (quiet || hasQuietFlag()) {
		return;
	}
	if (commandName() === "complete") {
		return;
	}
	const { isCI } = await import("./lib/interactive.js");
	if (isCI) {
		return;
	}
	const { readState, updateState } = await import("./lib/state.js");
	if (readState().completions?.prompted) {
		return;
	}
	updateState({ completions: { prompted: true } });
	const { log } = await import("./lib/ui/log.js");
	log.info(
		`Tip: run ${theme.code("cf complete <bash|zsh|fish|powershell> --install")} to install shell completions.`
	);
}

let telemetryModulePromise: Promise<typeof TelemetryModule> | undefined;

function loadTelemetry() {
	telemetryModulePromise ??= import("./lib/telemetry/index.js");
	return telemetryModulePromise;
}

function commandName(args = process.argv.slice(2)): string | undefined {
	return commandPath(args, 1)[0];
}

function commandPath(args = process.argv.slice(2), depth = 2): string[] {
	const path: string[] = [];
	for (let index = 0; index < args.length && path.length < depth; index++) {
		const arg = args[index];
		if (arg === undefined || arg === "--") {
			break;
		}
		if (globalFlagTakesValue(arg, args[index + 1])) {
			index++;
			continue;
		}
		if (
			fileOptionToken(arg) &&
			!arg.includes("=") &&
			!args[index + 1]?.startsWith("-")
		) {
			index++;
			continue;
		}
		if (!arg.startsWith("-")) {
			path.push(arg);
		}
	}
	return path;
}

async function maybeShowTelemetryNotice(quiet = false): Promise<void> {
	if (!process.stderr.isTTY) {
		return;
	}
	const args = process.argv.slice(2);
	if (quiet || hasQuietFlag(args)) {
		return;
	}
	if (args.includes("--help") || args.includes("-h")) {
		return;
	}
	if (excludesTelemetry(commandPath(args).join(" "))) {
		return;
	}
	const { getBannerLastShown, getTelemetryDispatcher, setBannerLastShown } =
		await loadTelemetry();
	if (!getTelemetryDispatcher().enabled) {
		return;
	}
	if (getBannerLastShown() === version) {
		return;
	}

	const { log } = await import("./lib/ui/log.js");
	log.info(
		`Cloudflare collects anonymous cf usage telemetry. Run ${theme.code("cf cli telemetry disable")} to opt out.`
	);
	setBannerLastShown(version);
}

async function flushTelemetry(): Promise<void> {
	try {
		await Promise.race([
			allTelemetryDispatchesSettled(),
			sleep(1000, undefined, { ref: false }),
		]);
	} catch {
		// Telemetry must not affect command behavior.
	}
}

// yargs words this singularly or plurally depending on the token count.
const UNKNOWN_COMMAND_MESSAGE = /^Unknown commands?: /;
const MISSING_COMMAND_MESSAGE = "You need to specify a command";

// Only the singular form has historically been bucketed as an unknown
// command; the plural keeps the resolved command name for continuity.
function isUnknownCommandError(error: unknown): boolean {
	return error instanceof Error && error.message.startsWith("Unknown command:");
}

interface YargsResolutionState {
	parsed?: false | { argv?: { _?: unknown } };
	getInternalMethods(): {
		getContext(): { commands: unknown };
		getCommandInstance(): { getCommands(): unknown };
	};
}

/**
 * Capture where command resolution stopped, read while yargs still holds the
 * failing level's context (it resets after parsing). Returns the raw tokens;
 * telemetry sanitises them before sending.
 */
function commandResolutionFailure(
	yargsInstance: unknown,
	message: string
): CommandResolutionFailure | undefined {
	let kind: CommandResolutionFailureKind;
	if (UNKNOWN_COMMAND_MESSAGE.test(message)) {
		kind = "unknown-subcommand";
	} else if (message === MISSING_COMMAND_MESSAGE) {
		kind = "missing-command";
	} else {
		return undefined;
	}

	try {
		const state = yargsInstance as YargsResolutionState;
		const internals = state.getInternalMethods();
		const knownCommand = internals.getContext().commands;
		const subcommands = internals.getCommandInstance().getCommands();
		const positionals = state.parsed ? state.parsed.argv?._ : undefined;
		if (
			!Array.isArray(knownCommand) ||
			!knownCommand.every((command) => typeof command === "string") ||
			!Array.isArray(subcommands)
		) {
			return undefined;
		}
		// A leaf has no subcommands, so yargs' strict-commands check reports any
		// positional the leaf did not consume as an unknown command.
		const knownCommandIsLeaf =
			knownCommand.length > 0 && subcommands.length === 0;
		return {
			kind:
				kind === "unknown-subcommand" && knownCommandIsLeaf
					? "surplus-positional"
					: kind,
			knownCommand,
			knownCommandIsLeaf,
			unknownTokens: Array.isArray(positionals)
				? positionals.slice(knownCommand.length).map(String)
				: [],
		};
	} catch {
		return undefined;
	}
}

function resolvedCommandName(yargsInstance: unknown): string | undefined {
	try {
		const commands = (
			yargsInstance as {
				getInternalMethods(): {
					getContext(): { commands: unknown };
				};
			}
		)
			.getInternalMethods()
			.getContext().commands;
		if (
			!Array.isArray(commands) ||
			commands.length === 0 ||
			!commands.every((command) => typeof command === "string")
		) {
			return undefined;
		}
		return commands.join(" ");
	} catch {
		return undefined;
	}
}

// Automatic help skips strict validation, so account for declared positionals
// before treating the next parsed token as an unknown command.
function unresolvedHelpCommands(yargsInstance: unknown): string[] {
	const instance = yargsInstance as {
		parsed: false | { argv: { _: unknown[]; help?: unknown } };
		getInternalMethods(): {
			getContext(): { commands: unknown; fullCommands: unknown };
		};
	};
	const parsed = instance.parsed;
	if (!parsed || parsed.argv.help !== true) {
		return [];
	}
	const { commands, fullCommands } = instance.getInternalMethods().getContext();
	if (!Array.isArray(commands) || !Array.isArray(fullCommands)) {
		return [];
	}
	const currentSyntax = fullCommands.at(-1);
	const positionals =
		typeof currentSyntax === "string"
			? (currentSyntax.match(/(?:<[^>]+>|\[[^\]]+\])/g) ?? [])
			: [];
	if (
		positionals.some((positional) => positional.slice(1, -1).endsWith(".."))
	) {
		return [];
	}
	return parsed.argv._.slice(commands.length + positionals.length).map(String);
}

class CliUsageError extends Error {
	constructor(
		message: string,
		readonly helpCommand: string
	) {
		super(message);
	}
}

function helpCommandFor(command: string | undefined): string {
	return `cf${command ? ` ${command}` : ""} --help`;
}

async function suggestCommands(
	failure: CommandResolutionFailure
): Promise<UnknownCommandHint | undefined> {
	try {
		const { unknownCommandHint } = await import("./lib/command-suggestions.js");
		return unknownCommandHint({
			words: [...failure.knownCommand, ...failure.unknownTokens],
		});
	} catch {
		// Suggestions must not replace the usage error.
		return undefined;
	}
}

/**
 * Telemetry records a suggestion that corrects the first unknown word in
 * place, as yargs' "Did you mean" message did, so its data stays comparable.
 */
function withSuggestedCommand(
	failure: CommandResolutionFailure,
	hint: UnknownCommandHint
): CommandResolutionFailure {
	const [path] = hint.paths;
	const depth = failure.knownCommand.length;
	if (
		path === undefined ||
		path.length !== depth + failure.unknownTokens.length ||
		failure.knownCommand.some((word, index) => path[index] !== word)
	) {
		return failure;
	}
	return {
		...failure,
		kind: "suggested-command",
		suggestedCommand: path[depth],
	};
}

function excludesTelemetry(command: string): boolean {
	const [root, subcommand] = command.split(" ");
	return root === "complete" || (root === "cli" && subcommand === "telemetry");
}

/**
 * The command the user most likely meant: the recognised path, then the
 * suggestion in place of the mistyped word. A typo such as
 * `cf clii telemetry disable` still expresses telemetry opt-out intent.
 */
function intendedCommand(failure: CommandResolutionFailure): string {
	const [first, ...rest] = failure.unknownTokens;
	const next = failure.suggestedCommand ?? first;
	return [
		...failure.knownCommand,
		...(next === undefined ? [] : [next]),
		...rest,
	]
		.join(" ")
		.toLowerCase();
}

async function reportParseErrorIfUnreported(
	error: unknown,
	resolvedCommand: string | undefined,
	resolutionFailure?: CommandResolutionFailure
): Promise<void> {
	if (wasCommandReported() || error instanceof CliExit) {
		return;
	}
	// Failures below the root keep the bucketing they had before resolution
	// detail was added, so existing per-command data stays comparable: only
	// yargs' singular "Unknown command:" becomes an unknown command, while a
	// suggestion or several unknown words keep the resolved command's name.
	// Root failures had no command name and were dropped; they are now
	// reported as unknown commands.
	const isUnknownCommand =
		(isUnknownCommandError(error) &&
			resolutionFailure?.kind !== "suggested-command") ||
		resolutionFailure?.knownCommand.length === 0;
	const command = isUnknownCommand ? undefined : resolvedCommand;
	if (
		(command === undefined && !isUnknownCommand) ||
		excludesTelemetry(command ?? commandPath().join(" ")) ||
		(resolutionFailure !== undefined &&
			excludesTelemetry(intendedCommand(resolutionFailure)))
	) {
		return;
	}

	try {
		const { getTelemetryDispatcher, UNKNOWN_COMMAND_EVENT } =
			await loadTelemetry();
		const { sanitizeError } =
			await import("./lib/telemetry/error-sanitization.js");
		const dispatcher = getTelemetryDispatcher();
		if (!dispatcher.enabled) {
			return;
		}
		const resolution = resolutionFailure
			? await describeResolutionFailure(resolutionFailure)
			: { argsUsed: [], argsCombination: "" };
		const telemetryEventName = command ?? UNKNOWN_COMMAND_EVENT;
		const base = {
			command: telemetryEventName,
			sanitizedArgs: {},
			...resolution,
		};
		dispatcher.sendCommandEvent("cf command started", base);
		dispatcher.sendCommandEvent("cf command finished", {
			...base,
			outcome: "error",
			durationMs: 0,
			...sanitizeError(error),
		});
	} catch {
		// Telemetry must not interfere with error reporting.
	}
}

async function describeResolutionFailure(failure: CommandResolutionFailure) {
	const { loadCommandVocabulary, sanitizeCommandResolution } =
		await import("./lib/telemetry/command-resolution.js");
	return sanitizeCommandResolution(
		failure,
		hideBin(process.argv),
		loadCommandVocabulary(Object.keys(GLOBAL_OPTIONS))
	);
}

async function reportHelpShown(command: string | undefined): Promise<void> {
	if (!command || excludesTelemetry(command)) {
		return;
	}
	try {
		const { getTelemetryDispatcher } = await loadTelemetry();
		getTelemetryDispatcher().sendAdhocEvent("cf help shown", { command });
	} catch {
		// Telemetry must not affect help or command behavior.
	}
}

/** Print the branded banner to stderr and the parseable version to stdout. */
function maybeHandleVersionEarly(update?: UpdateNotice): boolean {
	const rawArgs = process.argv.slice(2);
	const separator = rawArgs.indexOf("--");
	const args = separator === -1 ? rawArgs : rawArgs.slice(0, separator);
	if (!args.includes("--version") && !args.includes("-v")) {
		return false;
	}
	openSession(version, { quiet: hasQuietFlag(args), update });
	console.log(version);
	return true;
}

/**
 * Welcome screen for bare `cf` with no arguments.
 *
 * Yargs' default `demandCommand` failure prints a generic "You need
 * to specify a command" + the full --help. With ~6,400 generated
 * commands, that's unreadable. Instead, show a branded landing card:
 * the slim headline, a one-line tagline, a handful of "getting
 * started" pointers, and a link to docs. Users discover the full
 * command surface via `cf --help`, tab-completion, or the docs.
 */
function maybeShowSplash(update?: UpdateNotice): boolean {
	if (process.argv.slice(2).length > 0) {
		return false;
	}
	const lines = [
		renderPromptIntro(version, update),
		"",
		"The Cloudflare CLI — manage your account, zones, and developer platform.",
		"",
		`${theme.bold("Get started:")}`,
		`  ${theme.code("cf auth login")}               ${theme.muted("Authenticate with Cloudflare")}`,
		`  ${theme.code("cf --help")}                   ${theme.muted("Browse all commands")}`,
		`  ${theme.code("cf <command> --help")}         ${theme.muted("Per-command help")}`,
		`  ${theme.code("cf migrate")}                  ${theme.muted("Migrate a Wrangler project to cf")}`,
		`  ${theme.code("cf complete bash --install")}  ${theme.muted("Install shell completions")}`,
		"",
		`${theme.bold("Docs:")}      ${theme.brand("https://developers.cloudflare.com/")}`,
		"",
	];
	console.log(lines.join("\n"));
	return true;
}

/**
 * Print the cf banner above every command's output, unless suppressed.
 *
 * Suppressed when:
 *   - `--quiet` / `-q` is passed
 *   - stderr isn't a TTY (CI, pipes, redirects — banner is noise)
 *   - the command is the `cf complete` shell-completion hook (output
 *     must be parseable, no decoration). Covers both the init-script
 *     form (`cf complete bash`) and the runtime callback form
 *     (`cf complete -- <words…>`).
 *   - the command is bare `cf` (the splash renders its own headline)
 *     or `cf --version` (handled before normal command dispatch)
 */
function maybeOpenSession(quiet = false, update?: UpdateNotice): void {
	const rawArgs = process.argv.slice(2);
	const separator = rawArgs.indexOf("--");
	const args = separator === -1 ? rawArgs : rawArgs.slice(0, separator);
	if (args.length === 0) {
		return;
	}
	if (args.includes("--version") || args.includes("-v")) {
		return;
	}
	if (commandName(args) === "complete") {
		return;
	}
	openSession(version, { quiet: quiet || hasQuietFlag(args), update });
}

interface PreparedUpdateCheck {
	notice?: UpdateNotice;
	start(): void;
}

interface BuildCliOptions {
	onCommandResolved?: (command: string) => void;
	/** Receives the error `.fail` is about to throw for a resolution failure. */
	onCommandResolutionFailed?: (
		failure: CommandResolutionFailure,
		error: Error
	) => void;
	onHelpShown?: (command: string) => void;
	updateCheck?: PreparedUpdateCheck;
}

/**
 * Load the cached update result only when a branded banner is visible. The
 * returned starter detaches the registry refresh after that banner renders.
 */
async function prepareUpdateCheck(): Promise<PreparedUpdateCheck | undefined> {
	const args = process.argv.slice(2);
	if (hasQuietFlag(args)) {
		return undefined;
	}
	const command = commandName(args);
	if (
		command === "complete" ||
		command === "self-update" ||
		command === "self-upgrade" ||
		command === "update"
	) {
		return undefined;
	}
	const bannerWritesToStdout = args.length === 0;
	if (
		bannerWritesToStdout
			? process.stdout.isTTY !== true
			: process.stderr.isTTY !== true
	) {
		return undefined;
	}
	// CI can attach pseudo-TTYs, so the stream checks above are not sufficient
	// on their own. Avoid reading update state or starting a registry refresh in
	// CI even when the banner would otherwise be interactive.
	const { isCI } = await import("./lib/interactive.js");
	if (isCI) {
		return undefined;
	}
	const { getUpdateNotice, maybeStartBackgroundUpdateCheck } =
		await import("./lib/update-check.js");
	let started = false;
	return {
		notice: getUpdateNotice(version),
		start() {
			if (started) {
				return;
			}
			started = true;
			maybeStartBackgroundUpdateCheck();
		},
	};
}

/**
 * Construct the yargs CLI and its invocation disposer for a given argv.
 * Exposed so tests can build the CLI in isolation without triggering
 * auto-parsing.
 *
 * Yargs renders all help / group-help / per-command help itself; cf
 * only customises the section headings (brand-orange instead of the
 * yargs default `Commands:` / `Options:` / `Positionals:`) and groups
 * global flags into a `GLOBAL FLAGS` bucket so they don't intermix
 * with per-command options. Wrangler does the same thing.
 *
 * ## Global flags (live)
 *
 *   --help, -h            Show help
 *   --version, -v         Show plain version on stdout (banner on stderr)
 *   --quiet, -q           Suppress non-essential output
 *   --zone, -z            Zone ID or domain
 *   --profile             Use a specific auth profile
 *   --mode, -m            Mode used to evaluate project configuration
 *   --temporary-account   Use a temporary preview account (hidden)
 *   --event-code          Create the temporary account for an event (hidden)
 *   --local               Route via a cf-spawned Miniflare session
 *   --persist-to          Directory holding the local persisted state
 *
 * ## Reserved
 *
 * `FUTURE_OPTION_NAMES` and `flagOwnership` in `lib/global-options.ts`
 * list the names cf reserves beyond these, and why. Reserve a new
 * cross-cutting flag there before shipping it.
 */
export function buildCli(rawArgs: string[], options: BuildCliOptions = {}) {
	const {
		onCommandResolved,
		onCommandResolutionFailed,
		onHelpShown,
		updateCheck,
	} = options;
	let restoreCloudflareDotEnv: (() => void) | undefined;
	const orange = (s: string) => theme.brand(s);
	const delimiter = rawArgs.indexOf("--");
	const cfArgs = delimiter === -1 ? rawArgs : rawArgs.slice(0, delimiter);
	const [root, subcommand] = commandPath(cfArgs);
	const forwardsUnknownOptions =
		root === "dev" || (root === "containers" && subcommand === "ssh");
	const localFileWasSpecified = cfArgs.some(
		(arg) => fileOptionToken(arg) === "local"
	);
	const localWasSpecified = cfArgs.some(
		(arg) =>
			arg === "--local" || arg === "--no-local" || arg.startsWith("--local=")
	);

	const parser = yargs(rawArgs)
		.scriptName("cf")
		.parserConfiguration({ "sort-commands": true })
		// Yargs caps help at 80 columns by default, even in wider terminals.
		.wrap(process.stdout.columns || 80)
		.usage("$0 <command> [options]")
		.usage("\nThe Cloudflare CLI - manage your Cloudflare resources")
		// Brand the yargs section headers without rewriting the help
		// renderer. Same approach as wrangler: `updateStrings` rewrites
		// yargs's built-in labels in-place, so the rest of the help
		// layout (alignment, wrapping, `[boolean]` annotations) stays.
		.updateStrings({
			"Commands:": orange("Commands"),
			"Options:": orange("Options"),
			"Positionals:": orange("Positionals"),
			"Examples:": orange("Examples"),
		})
		.help("help", BUILTIN_OPTIONS.help.description)
		.alias(BUILTIN_OPTIONS.help.alias, "help");
	if (root === "dev" && localFileWasSpecified) {
		parser.option("local:file", { type: "string", hidden: true });
	}
	if (!forwardsUnknownOptions) {
		configureFileOptions(parser, cfArgs);
	}
	const cli = commandOptions(parser, GLOBAL_OPTIONS)
		// Bucket the cross-cutting flags into one block so they don't
		// intermix with per-command options on each --help screen.
		.group(
			[...Object.keys(GLOBAL_OPTIONS), ...Object.keys(BUILTIN_OPTIONS)],
			orange("Global flags")
		);

	// Hand-written commands. `lazyCommand` narrows the return type so
	// every registered command has its describe string surfaced eagerly
	// at registration time (so yargs help renders without dynamically
	// importing the underlying module).
	for (const command of handWrittenRoots) {
		cli.command(command);
	}

	// Register every generated product. Hidden products (those with
	// `hideCommand: true`, e.g. early-access kv/r2/d1 surfaces) are
	// invokable but suppressed from `--help` by passing
	// `describe: false` to yargs — same mechanism `tools` uses.
	for (const gc of generatedCommands) {
		if (gc.hideCommand) {
			cli.command({ ...gc.command, describe: false });
		} else {
			cli.command(gc.command);
		}
	}

	cli
		.middleware(async (argv) => {
			// Command middleware can suppress decoration before startup output.
			maybeOpenSession(argv.quiet, updateCheck?.notice);
			updateCheck?.start();
			const resolvedCommand = resolvedCommandName(cli);
			if (resolvedCommand !== undefined) {
				onCommandResolved?.(resolvedCommand);
			}
			try {
				await maybeShowTelemetryNotice(argv.quiet);
			} catch {
				// Telemetry must not affect command behavior.
			}
			try {
				await maybeShowCompletionsHint(argv.quiet);
			} catch {
				// Completion hints must not affect command behavior.
			}
			setProjectConfigMode(argv.mode);
			const rootCommand = String(argv._[0] ?? "");
			const persistTo = argv.persistTo ?? argv["persist-to"];
			if (
				!argv.help &&
				((rootCommand === "dev" &&
					(localWasSpecified || localFileWasSpecified)) ||
					(argv.local && HAND_WRITTEN_ROOTS.has(rootCommand)))
			) {
				throw new Error(`--local is not supported by cf ${rootCommand}.`);
			}

			if (!argv.help && rootCommand === "dev" && persistTo !== undefined) {
				throw new Error("--persist-to is not supported by cf dev.");
			}

			if (persistTo === "") {
				throw new Error("--persist-to requires a non-empty directory.");
			}

			if (persistTo !== undefined && !argv.local) {
				throw new Error("--persist-to can only be used with --local.");
			}

			if (argv["temporary-account"] && argv.local) {
				throw new Error("--temporary-account cannot be used with --local.");
			}
			const eventCode = argv["event-code"];
			// Never silently ignore an event code when real credentials apply.
			if (eventCode !== undefined && !argv["temporary-account"]) {
				throw new Error("--event-code requires --temporary-account.");
			}

			if (
				resolvedCommand !== undefined &&
				shouldApplyCloudflareDotEnv(resolvedCommand, argv.local)
			) {
				restoreCloudflareDotEnv = await applyCloudflareDotEnv(argv);
			}

			// Local mode bypasses profile credentials, so resolving and displaying
			// an active profile would be misleading.
			if (!argv.local) {
				const { resolveProfile, setTemporaryAccountRequested } =
					await import("./lib/oauth/index.js");
				setTemporaryAccountRequested(
					argv["temporary-account"],
					eventCode === undefined ? undefined : { eventCode }
				);
				const profile = resolveProfile(argv.profile);
				printActiveProfileLine(profile);
			}
		})
		.demandCommand(1, "You need to specify a command")
		// Keep these separate so runtime-schema commands can accept dynamic
		// options without also accepting surplus positional arguments.
		.strictCommands()
		.strictOptions()
		.version("version", BUILTIN_OPTIONS.version.description, version)
		.alias(BUILTIN_OPTIONS.version.alias, "version")
		.epilogue("For more information, visit https://developers.cloudflare.com/")
		// Don't call process.exit on parse failures — surface as a thrown
		// error so callers (bin/cf, dev.ts, tests) can handle it.
		.exitProcess(false)
		.fail((msg, err, yargsInstance) => {
			maybeOpenSession(false, updateCheck?.notice);
			updateCheck?.start();
			const resolvedCommand = resolvedCommandName(cli);
			if (resolvedCommand !== undefined) {
				onCommandResolved?.(resolvedCommand);
			}
			if (err) {
				throw err;
			}
			// Yargs checks the missing command before strict options. Let its
			// next validation report an unknown global flag when one is present.
			if (msg === "You need to specify a command" && cli.parsed) {
				const hasUnknownOption = Object.keys(cli.parsed.argv).some(
					(name) =>
						name !== "_" &&
						name !== "$0" &&
						!ROOT_OPTION_NAMES.has(
							name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)
						)
				);
				if (hasUnknownOption) {
					return;
				}
			}
			// A group invoked without a subcommand (e.g. `cf dns`, or a
			// nested `cf r2 buckets`) fails its `.demandCommand(1, …)`
			// with our distinct "Please specify a subcommand" message —
			// both the hand-written groups and the generated index shells
			// use it. Show the relevant `--help` instead of a bare error
			// (same UX wrangler's `subHelp` provides), using
			// `yargsInstance`'s rendered help so each group shows its own
			// subcommand list.
			if (msg === "Please specify a subcommand") {
				if (resolvedCommand !== undefined) {
					onHelpShown?.(resolvedCommand);
				}
				yargsInstance.showHelp("log");
				return;
			}
			const error = new CliUsageError(msg, helpCommandFor(resolvedCommand));
			const resolutionFailure =
				commandResolutionFailure(cli, msg) ??
				(resolvedCommand === undefined && /^Unknown arguments?:/.test(msg)
					? commandResolutionFailure(cli, MISSING_COMMAND_MESSAGE)
					: undefined);
			if (resolutionFailure) {
				onCommandResolutionFailed?.(resolutionFailure, error);
			}
			throw error;
		});

	// Every depth can replace `.usage()`, so add the notice at the point
	// yargs emits help rather than relying on a root-level usage string.
	const showHelp = cli.showHelp.bind(cli);
	cli.showHelp = (level?: string | ((help: string) => void)) => {
		// Runtime-schema handlers render their own help with showHelp("log").
		const unknownCommands =
			typeof level === "function" ? unresolvedHelpCommands(cli) : [];
		if (unknownCommands.length > 0) {
			const error = new CliUsageError(
				`Unknown command: ${unknownCommands[0]}`,
				helpCommandFor(resolvedCommandName(cli))
			);
			const resolutionFailure = commandResolutionFailure(cli, error.message);
			if (resolutionFailure) {
				onCommandResolutionFailed?.(
					{ ...resolutionFailure, unknownTokens: unknownCommands },
					error
				);
			}
			throw error;
		}
		return showHelp((help) => {
			const command = resolvedCommandName(cli);
			if (command !== undefined) {
				onCommandResolved?.(command);
			}
			onHelpShown?.(command ?? "cf");
			const message = decorateHelp(help, command);
			if (typeof level === "function") {
				level(message);
			} else if (level === "log") {
				console.log(message);
			} else {
				console.error(message);
			}
		});
	};
	const getHelp = cli.getHelp.bind(cli);
	cli.getHelp = async () =>
		decorateHelp(await getHelp(), resolvedCommandName(cli));

	return {
		cli,
		dispose: () => {
			restoreCloudflareDotEnv?.();
			restoreCloudflareDotEnv = undefined;
		},
	};
}

/**
 * Run cf with an explicit argv (post-`hideBin`) — i.e. just the command +
 * flag tokens, NOT including `node bin/cf`. Wraps `main()` by stubbing
 * `process.argv` for the duration of the call. Used by integration tests
 * that don't want to mutate `process.argv` themselves.
 */
export async function runMain(argv: string[]): Promise<void> {
	const original = process.argv;
	process.argv = ["node", "cf", ...argv];
	try {
		await main();
	} finally {
		process.argv = original;
	}
}

async function withJsonInterrupts(task: () => Promise<void>): Promise<void> {
	let cleanup = () => {};
	const interruption = new Promise<never>((_, reject) => {
		const interrupted = (signal: NodeJS.Signals) => {
			if (process.listenerCount(signal) === 1) {
				reject(new CliExit(signal === "SIGTERM" ? 143 : 130, { signal }));
			}
		};
		process.prependListener("SIGINT", interrupted);
		process.prependListener("SIGTERM", interrupted);
		cleanup = () => {
			process.off("SIGINT", interrupted);
			process.off("SIGTERM", interrupted);
		};
	});
	try {
		await Promise.race([interruption, Promise.resolve().then(task)]);
	} finally {
		cleanup();
	}
}

/**
 * Entry point for the CLI. Reads `process.argv`, dispatches to the yargs
 * command graph, and short-circuits via `CliExit` for early-exit paths
 * (--version, bare-cf splash).
 *
 * Help / group-help / per-command help are rendered by yargs itself;
 * cf only customises the section headings via `updateStrings`.
 *
 * Tests stub `process.argv` (and optionally `process.stdin.isTTY`, env
 * vars, etc.) then await `main()`, catching any `CliExit`. Most tests
 * should prefer `runMain(argv)` instead.
 */
export async function main(): Promise<void> {
	return commandAuth.run({}, runCli);
}

async function runCli(): Promise<void> {
	// Treat mode as invocation-scoped even when parsing fails before the global
	// middleware has a chance to set it for this invocation.
	setProjectConfigMode(undefined);
	beginTelemetryRun();

	// Delegation lives in bin/cf (before the bundle loads), never here —
	// dev/tests must run this checkout, not whatever a cwd pins.
	const updateCheck = await prepareUpdateCheck();
	if (maybeHandleVersionEarly(updateCheck?.notice)) {
		updateCheck?.start();
		throw new CliExit(0);
	}
	if (maybeShowSplash(updateCheck?.notice)) {
		updateCheck?.start();
		throw new CliExit(0);
	}

	let resolvedCommand: string | undefined;
	let resolutionFailure:
		| { failure: CommandResolutionFailure; error: Error }
		| undefined;
	let helpShown: string | undefined;
	const rawArgs = hideBin(process.argv);
	const { cli, dispose } = buildCli(rawArgs, {
		onCommandResolved: (command) => {
			resolvedCommand = command;
			const context = commandAuth.getStore();
			const root = command.split(" ")[0];
			if (context && root && !HAND_WRITTEN_ROOTS.has(root)) {
				context.product = root;
			}
		},
		onCommandResolutionFailed: (failure, error) => {
			resolutionFailure = { failure, error };
		},
		onHelpShown: (command) => {
			helpShown = command;
		},
		updateCheck,
	});
	// Help bypasses command middleware, so retain its startup decoration here.
	const jsonErrors = isAgenticOrNonInteractive();
	const separator = rawArgs.indexOf("--");
	const args = separator === -1 ? rawArgs : rawArgs.slice(0, separator);
	if (args.includes("--help") || args.includes("-h")) {
		maybeOpenSession(false, updateCheck?.notice);
		updateCheck?.start();
		try {
			await maybeShowCompletionsHint();
		} catch {
			// Completion hints must not affect command behavior.
		}
	}

	// Command handlers and yargs rethrow failures here. Render pretty errors
	// in the catch; in JSON mode, write the record in finally after cleanup
	// so it remains the last line on stderr. The binary entry maps rethrows
	// to exit codes without re-rendering, preserving explicit CliExit codes.
	let jsonFailure: { error: unknown; usage?: boolean } | undefined;
	try {
		const parse = async () => {
			await cli.parse();
			await reportHelpShown(helpShown);
		};
		await (jsonErrors ? withJsonInterrupts(parse) : parse());
	} catch (err) {
		if (err instanceof CliExit) {
			if (err.code !== 0) {
				if (jsonErrors) {
					jsonFailure = { error: err };
				} else if (err.diagnostic !== undefined) {
					console.error(err.formatDiagnostic?.() ?? err.diagnostic);
				}
			}
			throw err;
		}
		if (resolvedCommand === undefined) {
			try {
				await maybeShowTelemetryNotice();
			} catch {
				// Telemetry must not affect command behavior.
			}
			try {
				await maybeShowCompletionsHint();
			} catch {
				// Completion hints must not affect command behavior.
			}
		}
		// Only use the captured failure for the error `.fail` threw with it.
		const capturedFailure =
			resolutionFailure !== undefined && resolutionFailure.error === err
				? resolutionFailure.failure
				: undefined;
		const hint =
			err instanceof CliUsageError &&
			capturedFailure?.kind === "unknown-subcommand"
				? await suggestCommands(capturedFailure)
				: undefined;
		const failure =
			capturedFailure && hint
				? withSuggestedCommand(capturedFailure, hint)
				: capturedFailure;
		await reportParseErrorIfUnreported(
			err,
			resolvedCommand ?? resolvedCommandName(cli),
			failure
		);
		if (jsonErrors) {
			jsonFailure = { error: err, usage: err instanceof CliUsageError };
			throw err;
		}
		const handledError = handleError(err);
		if (err instanceof CliUsageError) {
			if (
				err.helpCommand === "cf --help" &&
				/^Unknown arguments?:/.test(err.message)
			) {
				console.error(`\nGlobal flags:\n${GLOBAL_FLAGS_LIST}`);
			}
			console.error(
				hint?.text ??
					"\n" +
						theme.italic(
							`For more information, run ${theme.code(err.helpCommand)}`
						)
			);
		}
		throw handledError;
	} finally {
		const cleanup = async () => {
			dispose();
			// Miniflare keeps workerd and a loopback server alive. The disposer is
			// registered lazily, so non-local commands do not import Miniflare.
			await disposeLocalRuntime();
			await flushTelemetry();
		};
		await cleanup().catch((cleanupError: unknown) => {
			if (jsonFailure) {
				return;
			}
			if (jsonErrors) {
				writeJsonError(cleanupError);
			}
			throw cleanupError;
		});
		if (jsonFailure) {
			writeJsonError(jsonFailure.error, jsonFailure.usage);
		}
	}
}
