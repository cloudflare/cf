/**
 * Suggestions for words that name no cf command: up to two close commands,
 * with `cf cli search` as the fallback.
 *
 * MiniSearch, which also backs `cf cli search`, matches the words against
 * command paths alone. Every word must match a path word, within a typo or
 * two, in any order, so `cf list zones` still finds `cf zones list`.
 */
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import MiniSearch from "minisearch";
import { isCommandsMetadata, loadMeta } from "./metadata.js";
import { theme } from "./ui/theme.js";
import type { CommandsMetadata } from "./command-meta.js";

export interface UnknownCommandHint {
	/** One close command path, or two equally close; empty when none is. */
	paths: string[][];
	/** Lines to print after the error, starting with a blank line. */
	text: string;
}

export interface UnknownCommandInput {
	/** The positional words yargs parsed. */
	words: readonly string[];
	/** The raw arguments, whose flags the suggestions keep. */
	argv: readonly string[];
	metadata?: CommandsMetadata;
	platform?: NodeJS.Platform;
}

const splitPath = (path: string) => path.split(" ");

function findCommands(
	metadata: CommandsMetadata,
	words: readonly string[]
): string[][] {
	const paths = new Set<string>();
	for (const command of metadata.commands) {
		// Hidden commands stay out, as they stay out of help and completions.
		if (!command.hideCommand) {
			for (let depth = 1; depth <= command.fullPath.length; depth++) {
				paths.add(command.fullPath.slice(0, depth).join(" "));
			}
		}
	}
	const index = new MiniSearch<{ path: string }>({
		fields: ["path"],
		idField: "path",
		// Keep hyphenated words whole, so "zone" does not match "zone-transfers".
		tokenize: splitPath,
	});
	index.addAll([...paths].map((path) => ({ path })));
	const results = index.search(words.join(" "), {
		combineWith: "AND",
		prefix: false,
		// Short words allow one typo, so "tail" never becomes "tags".
		fuzzy: (term) => (term.length <= 4 ? 1 : 2),
		// Each path word the user did not type halves the score.
		boostDocument: (path: string) =>
			0.5 ** Math.max(0, splitPath(path).length - words.length),
	});
	const top = results[0]?.score ?? 0;
	const best = results
		.filter(({ score }) => score >= top * 0.99)
		.map(({ id }): string => id)
		.sort((left, right) => left.localeCompare(right));
	// More equally close commands would be a guess.
	return best.length <= 2 ? best.map(splitPath) : [];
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

/** The suggested command, followed by the flags the user typed. */
function invocation(
	path: readonly string[],
	words: readonly string[],
	argv: readonly string[],
	platform: NodeJS.Platform
): string {
	let next = 0;
	const flags = argv.filter((token) => {
		if (token !== words[next]) {
			return true;
		}
		next++;
		return false;
	});
	return [
		"cf",
		...path,
		...flags.map((flag) => quoteArgument(flag, platform)),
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
	words,
	argv,
	metadata = loadCommandsMetadata() ?? undefined,
	platform = process.platform,
}: UnknownCommandInput): UnknownCommandHint | undefined {
	if (metadata === undefined) {
		return undefined;
	}
	const paths = findCommands(metadata, words);
	return {
		paths,
		text: formatHint(
			paths.map((path) => invocation(path, words, argv, platform)),
			words.join(" "),
			platform
		),
	};
}
