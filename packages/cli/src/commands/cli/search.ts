import MiniSearch from "minisearch";
import { CliExit } from "../../lib/cli-exit.js";
import { isCommandsMetadata, loadMeta } from "../../lib/metadata.js";
import { formatOutput } from "../../lib/output.js";
import { runWithTelemetry } from "../../lib/telemetry/run.js";
import { searchKeywords } from "./search-keywords.js";
import type { CommandMeta, CommandsMetadata } from "../../lib/metadata.js";
import type { CommandModule } from "yargs";

interface SearchDocument {
	command: string;
	summary: string;
	description: string;
	keywords: string;
	context: string;
}

// Filler words say nothing about which command is wanted, yet matched
// exactly, by prefix and fuzzily they favour summaries that happen to contain
// them: "a" in "create a queue" matched "Create a Queue Consumer". Only whole
// query words are dropped, so names such as `transfer-in` keep every part;
// words like "in" and "to" stay because they can name the operation.
const queryStopWords = new Set(["a", "an", "the", "for"]);

function withoutStopWords(query: string): string {
	const words = query.split(/\s+/).filter(Boolean);
	const kept = words.filter((word) => !queryStopWords.has(word.toLowerCase()));
	return (kept.length > 0 ? kept : words).join(" ");
}

interface SearchArgs {
	query: string;
}

// Hidden commands stay out of results as they stay out of help and
// completions.
function isSearchable(command: CommandMeta): boolean {
	return !command.hideCommand && !command.search?.exclude;
}

function toSearchDocument(
	command: CommandMeta,
	descriptions: Record<string, string>
): SearchDocument {
	const parents = command.fullPath
		.slice(0, -1)
		.map((_, index) => command.fullPath.slice(0, index + 1).join(" "));
	return {
		command: command.command,
		summary: command.summary || command.description.split("\n")[0] || "",
		description: command.description,
		keywords: [
			...(command.search?.keywords ?? []),
			...(searchKeywords[command.command] ?? []),
		].join(" "),
		context: [
			...parents.map((path) => descriptions[path] ?? ""),
			...command.arguments.map((arg) => `${arg.name} ${arg.description}`),
			...command.options.map(
				(option) => `${option.name} ${option.description}`
			),
		].join(" "),
	};
}

export function searchCommands(
	metadata: CommandsMetadata,
	query: string
): Pick<SearchDocument, "command" | "summary">[] {
	const documents = metadata.commands
		.filter(isSearchable)
		.map((command) => toSearchDocument(command, metadata.descriptions ?? {}));
	const index = new MiniSearch<SearchDocument>({
		fields: ["command", "summary", "description", "keywords", "context"],
		storeFields: ["command", "summary"],
		idField: "command",
	});
	index.addAll(documents);
	return index
		.search(withoutStopWords(query), {
			prefix: true,
			fuzzy: 0.2,
			boost: {
				command: 8,
				summary: 5,
				description: 2,
				keywords: 5,
				context: 0.5,
			},
		})
		.slice(0, 5)
		.map(({ command, summary }) => ({ command, summary }));
}

const search: CommandModule<object, SearchArgs> & { describe: string } = {
	command: "search <query>",
	describe: "Search all CLI commands by intent",
	builder: (yargs) =>
		yargs.positional("query", {
			describe: "Search terms or a description of what you want to do",
			type: "string",
			demandOption: true,
		}),
	handler: (argv) =>
		runWithTelemetry(
			{ command: "cli search", recordArgs: false, searchQuery: argv.query },
			argv as Record<string, unknown>,
			() => {
				const metadata = loadMeta(
					import.meta.url,
					"commands.json",
					isCommandsMetadata
				);
				if (!metadata) {
					console.error("Error: Could not load commands.json.");
					throw new CliExit(1);
				}
				formatOutput(searchCommands(metadata, argv.query));
			}
		),
};

export default search;
