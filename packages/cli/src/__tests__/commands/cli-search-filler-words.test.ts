import { describe, expect, it } from "vite-plus/test";
import { searchCommands } from "../../commands/cli/search.js";
import type { CommandsMetadata } from "../../lib/metadata.js";

async function topResult(query: string): Promise<string | undefined> {
	const metadata = await import(
		"../../commands/_generated/_meta/commands.json",
		{ with: { type: "json" } }
	);
	return searchCommands(metadata.default as CommandsMetadata, query)[0]
		?.command;
}

// cf cli search leaves filler words such as "a" and "to" out of a query,
// except where the query spells out a hyphenated command name containing one.
describe("cf cli search filler words in command names", () => {
	it.each([
		["to markdown", "cf ai to-markdown"],
		["AI to Markdown", "cf ai to-markdown"],
		["convert a pdf to markdown", "cf ai to-markdown"],
	])("ranks %j to %s", async (query, expected) => {
		expect(await topResult(query)).toBe(expected);
	});

	it("still ignores filler words that only appear in other names", async () => {
		expect(await topResult("set a secret for a worker")).toBe(
			"cf workers secrets update"
		);
	});
});
