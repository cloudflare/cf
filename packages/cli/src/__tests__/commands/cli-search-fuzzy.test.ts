import { describe, expect, it } from "vite-plus/test";
import { searchCommands } from "../../commands/cli/search.js";
import type { CommandMeta, CommandsMetadata } from "../../lib/metadata.js";

function command(path: string, description: string): CommandMeta {
	const fullPath = path.split(" ");
	return {
		command: `cf ${path}`,
		name: fullPath.at(-1) ?? path,
		fullPath,
		description,
		usage: `cf ${path}`,
		arguments: [],
		options: [],
	};
}

function search(commands: CommandMeta[], query: string): string[] {
	return searchCommands(
		{ version: "1.0", generatedAt: "build-time", commands },
		query
	).map((result) => result.command);
}

describe("cf cli search fuzzy matching", () => {
	it("corrects a short word that no command uses", () => {
		expect(
			search(
				[command("zones list", "List zones"), command("dns get", "Get DNS")],
				"zons"
			)
		).toEqual(["cf zones list"]);
	});

	it("corrects a short word that only starts other words", () => {
		expect(
			search(
				[
					command("secrets list", "List secrets"),
					command("literals set", "Set a literal"),
				],
				"lit"
			)
		).toContain("cf secrets list");
	});

	it("corrects a short word that only a description uses", () => {
		expect(
			search(
				[
					command("servers read", "Read a server"),
					command(
						"indicators list",
						"List indicators\nIndicators include red flags."
					),
				],
				"red"
			)
		).toContain("cf servers read");
	});

	it("does not turn a short word that a command uses into another one", () => {
		expect(
			search(
				[
					command("widgets get", "Get a widget"),
					command("widgets set", "Set a widget"),
				],
				"get"
			)
		).toEqual(["cf widgets get"]);
	});

	it("still corrects a typo in a longer word", () => {
		expect(search([command("zones list", "List zones")], "zonnes")).toEqual([
			"cf zones list",
		]);
	});

	it.each([
		["list zons", "cf zones list"],
		["lit worker secrets", "cf workers secrets list"],
		["mcp servers red", "cf mcp servers read"],
		["list ones", "cf zones list"],
	])("ranks %j to %s despite the typo", async (query, expected) => {
		const metadata = (
			await import("../../commands/_generated/_meta/commands.json", {
				with: { type: "json" },
			})
		).default as CommandsMetadata;
		expect(searchCommands(metadata, query)[0]?.command).toBe(expected);
	});
});
