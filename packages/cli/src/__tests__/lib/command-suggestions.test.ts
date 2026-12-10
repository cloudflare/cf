import { describe, expect, it } from "vite-plus/test";
import {
	quoteArgument,
	unknownCommandHint,
} from "../../lib/command-suggestions.js";
import type { CommandMeta, CommandsMetadata } from "../../lib/command-meta.js";

function command(path: string, hidden = false): CommandMeta {
	const fullPath = path.split(" ");
	return {
		command: `cf ${path}`,
		name: fullPath.at(-1) ?? "",
		fullPath,
		description: "",
		usage: `cf ${path}`,
		arguments: [],
		options: [],
		...(hidden ? { hideCommand: true } : {}),
	};
}

const metadata: CommandsMetadata = {
	version: "test",
	generatedAt: "build-time",
	commands: [
		command("zones list"),
		command("zone-transfers acls list"),
		command("observability tail"),
		command("tunnels tail"),
		command("tags list"),
		command("alpha logs list"),
		command("beta logs list"),
		command("gamma logs list"),
		command("tools", true),
	],
};

function hint(words: string[], argv = words) {
	return unknownCommandHint({ words, argv, metadata, platform: "linux" });
}

describe("unknownCommandHint", () => {
	it.each([
		[["zone", "list"]],
		[["zones", "lst"]],
		[["list", "zones"]],
		[["Zones", "List"]],
	])("corrects %j to the closest command", (words) => {
		expect(hint(words)?.text).toBe(
			`\nDid you mean?\n  cf zones list\n\nNot it? Run cf cli search "${words.join(" ")}"`
		);
	});

	it("keeps hyphenated path words whole", () => {
		expect(hint(["zone", "acls", "list"])?.paths).toEqual([]);
	});

	it("allows one typo in a short word, so tail never becomes tags", () => {
		expect(hint(["tags", "lst"])?.paths).toEqual([["tags", "list"]]);
		expect(hint(["tail"])?.paths.flat()).not.toContain("tags");
	});

	it("adds a group left out, listing two equally close commands", () => {
		expect(hint(["tail"])?.text).toContain(
			"Did you mean one of these?\n  cf observability tail\n  cf tunnels tail\n"
		);
	});

	it("shows no command when more are equally close", () => {
		expect(hint(["logs", "list"])?.paths).toEqual([]);
	});

	it("leaves out hidden commands", () => {
		expect(hint(["toolz"])?.paths).toEqual([]);
	});

	it("points to search when no command is close", () => {
		expect(hint(["unrecognizable", "words"])?.text).toBe(
			'\nFind the right command with cf cli search "unrecognizable words"'
		);
	});

	it("keeps the flags the user typed", () => {
		expect(
			hint(
				["zone", "list"],
				["--profile", "work", "zone", "list", "--name", "a b"]
			)?.text
		).toContain('  cf zones list --profile work --name "a b"\n');
	});
});

describe("quoteArgument", () => {
	it.each([
		["example.com", "example.com"],
		["--name=example", "--name=example"],
		["SELECT 1", '"SELECT 1"'],
		["", '""'],
	])("quotes %j only as needed on every platform", (argument, expected) => {
		expect(quoteArgument(argument, "linux")).toBe(expected);
		expect(quoteArgument(argument, "win32")).toBe(expected);
	});

	it("quotes shell-specific characters for POSIX shells", () => {
		expect(quoteArgument("it's $HOME", "darwin")).toBe(`'it'\\''s $HOME'`);
	});

	it("quotes shell-specific characters for Windows shells", () => {
		expect(quoteArgument('say "hi"', "win32")).toBe('"say ""hi"""');
	});
});
