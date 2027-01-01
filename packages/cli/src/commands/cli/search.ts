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

// Words that carry no intent in a query such as "send a message to a queue".
// Searching on them by prefix let "a" match every word starting with "a",
// so commands such as `queues messages ack` won queries about other tasks.
// They are kept where the query spells out a hyphenated command name that
// contains them, such as "to markdown" for `ai to-markdown`.
const FILLER_WORDS = new Set([
	"a",
	"an",
	"the",
	"to",
	"of",
	"in",
	"on",
	"for",
	"from",
	"with",
	"into",
	"by",
	"at",
	"my",
	"and",
	"or",
]);

function queryTermFilter(
	query: string,
	commands: CommandMeta[]
): (term: string) => string | null {
	const words = query.toLowerCase().split(/[^\p{L}\p{N}]+/u);
	const segments = new Set(
		commands.flatMap((command) =>
			command.fullPath.filter((segment) => segment.includes("-"))
		)
	);
	const kept = new Set<string>();
	words.forEach((word, index) => {
		if (
			FILLER_WORDS.has(word) &&
			((index > 0 && segments.has(`${words[index - 1]}-${word}`)) ||
				segments.has(`${word}-${words[index + 1]}`))
		) {
			kept.add(word);
		}
	});
	return (term) => {
		const lower = term.toLowerCase();
		return FILLER_WORDS.has(lower) && !kept.has(lower) ? null : lower;
	};
}

export function searchCommands(
	metadata: CommandsMetadata,
	query: string
): Pick<SearchDocument, "command" | "summary">[] {
	const searchable = metadata.commands.filter(isSearchable);
	const documents = searchable.map((command) =>
		toSearchDocument(command, metadata.descriptions ?? {})
	);
	const index = new MiniSearch<SearchDocument>({
		fields: ["command", "summary", "description", "keywords", "context"],
		storeFields: ["command", "summary"],
		idField: "command",
	});
	index.addAll(documents);
	return index
		.search(query, {
			processTerm: queryTermFilter(query, searchable),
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
					throw new CliExit(1, {
						diagnostic: "Error: Could not load commands.json.",
					});
				}
				formatOutput(searchCommands(metadata, argv.query));
			}
		),
};

export default search;
