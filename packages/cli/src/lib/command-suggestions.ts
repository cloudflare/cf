/**
 * Suggestions for an invocation that names no cf command: up to two close
 * commands, with `cf cli search` as the fallback.
 *
 * MiniSearch, which also backs `cf cli search`, ranks commands by their path
 * words alone here. Every typed word must match a path word within a few
 * typos, in any order, so `cf list zones` still finds `cf zones list`.
 */
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import MiniSearch from "minisearch";
import { isCommandsMetadata, loadMeta } from "./metadata.js";
import { theme } from "./ui/theme.js";
import type { CommandsMetadata } from "./command-meta.js";

interface Target {
	/** Positional arguments the command accepts; groups accept none. */
	positionals: number;
	/** Flag names and aliases the command accepts; groups accept none. */
	flags: ReadonlySet<string>;
}

interface CommandIndex {
	paths: MiniSearch<{ path: string }>;
	targets: ReadonlyMap<string, Target>;
}

export interface CommandMatch {
	/** One close command path, or two equally close; empty when none is. */
	paths: string[][];
	/** How many leading words named the command; the rest are arguments. */
	commandWords: number;
}

export interface UnknownCommandHint extends CommandMatch {
	/** Lines to print after the error, starting with a blank line. */
	text: string;
}

export interface UnknownCommandInput {
	/** Positional words as yargs parsed them: command words, then arguments. */
	words: readonly string[];
	/** The raw arguments, whose flags the suggestions keep. */
	argv: readonly string[];
	/** Flags every command accepts, which never narrow the match. */
	globalFlags: ReadonlySet<string>;
	metadata?: CommandsMetadata;
	platform?: NodeJS.Platform;
}

const GROUP: Target = { positionals: 0, flags: new Set() };

const splitPath = (path: string) => path.split(" ");

function createCommandIndex(metadata: CommandsMetadata): CommandIndex {
	const targets = new Map<string, Target>();
	for (const command of metadata.commands) {
		// Hidden commands stay out, as they stay out of help and completions.
		if (command.hideCommand) {
			continue;
		}
		for (let depth = 1; depth < command.fullPath.length; depth++) {
			const group = command.fullPath.slice(0, depth).join(" ");
			if (!targets.has(group)) {
				targets.set(group, GROUP);
			}
		}
		targets.set(command.fullPath.join(" "), {
			positionals: /\.\.\.?[>\]]/.test(command.usage)
				? Number.POSITIVE_INFINITY
				: command.arguments.length,
			flags: new Set(
				command.options.flatMap(({ name, alias }) => [
					name,
					...(alias === undefined ? [] : [alias].flat()),
				])
			),
		});
	}
	const paths = new MiniSearch<{ path: string }>({
		fields: ["path"],
		idField: "path",
		// Keep hyphenated words whole, so "zone" does not match "zone-transfers".
		tokenize: splitPath,
	});
	paths.addAll([...targets.keys()].map((path) => ({ path })));
	return { paths, targets };
}

// Short words allow one typo, so "tail" never becomes "tags".
function typoLimit(word: string): number {
	return word.length <= 4 ? 1 : word.length <= 8 ? 2 : 3;
}

// Levenshtein distance that also counts swapping two adjacent letters as one
// typo, so "lsit" is one typo from "list".
function typos(a: string, b: string): number {
	const width = b.length + 1;
	const distances: number[] = [];
	const at = (i: number, j: number) => distances[i * width + j] ?? 0;
	for (let i = 0; i <= a.length; i++) {
		for (let j = 0; j <= b.length; j++) {
			let distance = i + j;
			if (i > 0 && j > 0) {
				distance = Math.min(
					at(i - 1, j) + 1,
					at(i, j - 1) + 1,
					at(i - 1, j - 1) + (a[i - 1] === b[j - 1] ? 0 : 1)
				);
				if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
					distance = Math.min(distance, at(i - 2, j - 2) + 1);
				}
			}
			distances[i * width + j] = distance;
		}
	}
	return at(a.length, b.length);
}

/**
 * Whether each typed word matches its own path word within its typo limit,
 * leaving at most the first path word untyped: "tail" can find
 * `observability tail`, but not a command with "tail" deeper in its path.
 */
function fitsPath(path: string[], words: string[]): boolean {
	const matched = new Set<number>();
	for (const word of words) {
		let best: { index: number; typos: number } | undefined;
		for (const [index, segment] of path.entries()) {
			const distance = typos(word, segment);
			if (
				!matched.has(index) &&
				distance <= typoLimit(word) &&
				(best === undefined || distance < best.typos)
			) {
				best = { index, typos: distance };
			}
		}
		if (best === undefined) {
			return false;
		}
		matched.add(best.index);
	}
	return path.every((_, index) => index === 0 || matched.has(index));
}

function acceptsInput(
	target: Target | undefined,
	args: number,
	flags: readonly string[]
): boolean {
	return (
		target !== undefined &&
		args <= target.positionals &&
		flags.every(
			(flag) =>
				target.flags.has(flag) ||
				(flag.startsWith("no-") && target.flags.has(flag.slice(3)))
		)
	);
}

function findCommands(
	index: CommandIndex,
	words: readonly string[],
	flags: readonly string[]
): CommandMatch {
	// Trailing words may be arguments: drop them until the rest names a
	// command that accepts them.
	for (let count = words.length; count > 0; count--) {
		const typed = words.slice(0, count).map((word) => word.toLowerCase());
		const results = index.paths.search(typed.join(" "), {
			combineWith: "AND",
			prefix: false,
			// One more than the typo limit, because MiniSearch counts a swap of
			// adjacent letters as two typos. `fitsPath` enforces the limit.
			fuzzy: (term) => typoLimit(term) + (term.length > 2 ? 1 : 0),
			// Each path word the user did not type halves the score.
			boostDocument: (path: string) =>
				0.5 ** Math.max(0, splitPath(path).length - count),
			filter: ({ id }) =>
				acceptsInput(index.targets.get(id), words.length - count, flags) &&
				fitsPath(splitPath(id), typed),
		});
		const [first] = results;
		if (first !== undefined) {
			const best = results
				.filter(({ score }) => score >= first.score * 0.99)
				.map(({ id }): string => id)
				.sort((left, right) => left.localeCompare(right));
			// More equally close commands would be a guess.
			return {
				paths: best.length <= 2 ? best.map(splitPath) : [],
				commandWords: count,
			};
		}
	}
	return { paths: [], commandWords: words.length };
}

/** Flag names in kebab case, without dashes, values, or global flags. */
function typedFlags(
	argv: readonly string[],
	globalFlags: ReadonlySet<string>
): string[] {
	const flags: string[] = [];
	for (const token of argv) {
		if (token === "--") {
			break;
		}
		if (!token.startsWith("-") || token === "-" || /^-\d/.test(token)) {
			continue;
		}
		const [name = ""] = token.replace(/^--?/, "").split("=");
		flags.push(
			...(token.startsWith("--")
				? [name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)]
				: name.split(""))
		);
	}
	return flags.filter((flag) => !globalFlags.has(flag));
}

/** Quote an argument for the user's shell only when it needs quoting. */
export function quoteArgument(
	argument: string,
	platform: NodeJS.Platform = process.platform
): string {
	if (/^[\w@%+=:,./-]+$/.test(argument)) {
		return argument;
	}
	// Double quotes work the same in POSIX shells, PowerShell, and cmd.exe
	// unless the argument holds characters they treat differently.
	if (!/["$`\\!]/.test(argument)) {
		return `"${argument}"`;
	}
	return platform === "win32"
		? `"${argument.replaceAll('"', '""')}"`
		: `'${argument.replaceAll("'", `'\\''`)}'`;
}

/**
 * The suggested invocation: the corrected command, then the arguments and
 * flags the user typed.
 */
function invocation(
	path: readonly string[],
	words: readonly string[],
	commandWords: number,
	argv: readonly string[],
	platform: NodeJS.Platform
): string {
	const separator = argv.indexOf("--");
	const options = separator === -1 ? argv : argv.slice(0, separator);
	const rest: string[] = [];
	let next = 0;
	for (const token of options) {
		if (token === words[next]) {
			next++;
		} else {
			rest.push(token);
		}
	}
	// yargs can rewrite a positional, such as "0x1f" to 31. Without every word
	// in place, suggest the command alone rather than wrong arguments.
	if (next < words.length) {
		return ["cf", ...path].join(" ");
	}
	return [
		"cf",
		...path,
		...[
			...words.slice(commandWords),
			...rest,
			...(separator === -1 ? [] : argv.slice(separator)),
		].map((argument) => quoteArgument(argument, platform)),
	].join(" ");
}

function formatHint(
	commands: readonly string[],
	query: string,
	platform: NodeJS.Platform
): string {
	const search = theme.code(`cf cli search ${quoteArgument(query, platform)}`);
	if (commands.length === 0) {
		return `\n${theme.italic(`Find the right command with ${search}`)}`;
	}
	return [
		"",
		commands.length === 1 ? "Did you mean?" : "Did you mean one of these?",
		...commands.map((command) => `  ${theme.code(command)}`),
		"",
		theme.italic(`Not it? Run ${search}`),
	].join("\n");
}

function loadCommandsMetadata(): CommandsMetadata | null {
	// The bundled chunk sits next to `dist/_meta/`; the source module needs an
	// anchor inside `src/commands/`, beside `_generated/`.
	const sourceAnchor = pathToFileURL(
		join(import.meta.dirname, "..", "commands", "_")
	).href;
	return (
		loadMeta(import.meta.url, "commands.json", isCommandsMetadata) ??
		loadMeta(sourceAnchor, "commands.json", isCommandsMetadata)
	);
}

/**
 * Suggest commands for words that name no cf command. Returns `undefined`
 * when the command catalogue cannot load.
 */
export function unknownCommandHint({
	words: parsedWords,
	argv,
	globalFlags,
	metadata = loadCommandsMetadata() ?? undefined,
	platform = process.platform,
}: UnknownCommandInput): UnknownCommandHint | undefined {
	if (metadata === undefined) {
		return undefined;
	}
	// yargs also lists the words after "--" as positionals; they are never
	// command words, and the suggestion keeps them after its own "--".
	const separator = argv.indexOf("--");
	const passthrough = separator === -1 ? [] : argv.slice(separator + 1);
	const words =
		passthrough.length > 0 &&
		parsedWords.slice(-passthrough.length).join("\0") === passthrough.join("\0")
			? parsedWords.slice(0, -passthrough.length)
			: parsedWords;
	const match = findCommands(
		createCommandIndex(metadata),
		words,
		typedFlags(argv, globalFlags)
	);
	const commands = match.paths.map((path) =>
		invocation(path, words, match.commandWords, argv, platform)
	);
	return {
		...match,
		text: formatHint(
			commands,
			words.slice(0, match.commandWords).join(" "),
			platform
		),
	};
}
