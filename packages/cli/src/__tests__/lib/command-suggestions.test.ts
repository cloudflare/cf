import { describe, expect, it } from "vite-plus/test";
import {
	quoteArgument,
	unknownCommandHint,
} from "../../lib/command-suggestions.js";
import type {
	CommandMeta,
	CommandsMetadata,
	OptionMeta,
} from "../../lib/command-meta.js";

function command(
	path: string,
	{
		positionals = [],
		options = [],
		usage,
		hidden,
	}: {
		positionals?: string[];
		options?: (string | Pick<OptionMeta, "name" | "alias">)[];
		usage?: string;
		hidden?: boolean;
	} = {}
): CommandMeta {
	const fullPath = path.split(" ");
	return {
		command: `cf ${path}`,
		name: fullPath.at(-1) ?? "",
		fullPath,
		description: "",
		usage: usage ?? `cf ${path}`,
		arguments: positionals.map((name, position) => ({
			name,
			position,
			type: "string",
			required: true,
			description: "",
		})),
		options: options.map((option) => ({
			...(typeof option === "string" ? { name: option } : option),
			type: "string",
			required: false,
			description: "",
		})),
		...(hidden ? { hideCommand: true } : {}),
	};
}

const metadata: CommandsMetadata = {
	version: "test",
	generatedAt: "build-time",
	commands: [
		command("zones list", { options: ["name", "per-page"] }),
		command("zones get", { positionals: ["zone-id"], options: ["name"] }),
		command("zone-transfers acls list"),
		command("observability tail", {
			options: [{ name: "worker", alias: "w" }, "all"],
		}),
		command("tunnels tail", { positionals: ["tunnel"] }),
		command("workers secrets list"),
		command("secrets-store secrets list"),
		command("workers triggers deploy"),
		command("registrar check", {
			positionals: ["domains"],
			usage: "cf registrar check <domains...>",
		}),
		command("tags list"),
		command("alpha logs list"),
		command("beta logs list"),
		command("gamma logs list"),
		command("tools", { hidden: true }),
	],
};

const globalFlags = new Set(["profile", "quiet", "q", "help", "h"]);

// Takes every token after a flag as its value, as yargs does for flags it
// does not know.
function hint(argv: string[], platform: NodeJS.Platform = "linux") {
	const words = argv.filter(
		(token, index) =>
			!token.startsWith("-") && !argv[index - 1]?.startsWith("-")
	);
	return unknownCommandHint({ words, argv, globalFlags, metadata, platform });
}

describe("unknownCommandHint", () => {
	it.each([
		[["zone", "list"], "cf zones list"],
		[["zones", "lsit"], "cf zones list"],
		[["list", "zones"], "cf zones list"],
		[["Zones", "List"], "cf zones list"],
	])("corrects %j to the closest command", (argv, expected) => {
		expect(hint(argv)?.text).toBe(
			`\nDid you mean?\n  ${expected}\n\nNot it? Run cf cli search "${argv.join(" ")}"`
		);
	});

	it("keeps hyphenated path words whole", () => {
		expect(hint(["zone", "acls", "list"])?.paths).toEqual([]);
	});

	it("allows one typo in a short word, so tail never becomes tags", () => {
		expect(hint(["tags", "lst"])?.paths).toEqual([["tags", "list"]]);
		expect(hint(["tail"])?.paths.flat()).not.toContain("tags");
	});

	it("adds one left-out group, only in front", () => {
		expect(hint(["tail", "--all"])?.paths).toEqual([["observability", "tail"]]);
		expect(hint(["workers", "deploy"])?.paths).toEqual([]);
	});

	it("keeps only commands accepting the typed flags", () => {
		expect(hint(["tail", "-w", "example"])?.paths).toEqual([
			["observability", "tail"],
		]);
		expect(hint(["tail", "--no-all"])?.paths).toEqual([
			["observability", "tail"],
		]);
		expect(hint(["zone", "list", "--perPage", "5"])?.paths).toEqual([
			["zones", "list"],
		]);
		expect(hint(["zone", "list", "--bogus"])?.paths).toEqual([]);
	});

	it("ignores global flags when matching", () => {
		expect(hint(["tail", "--profile", "work", "-q"])?.text).toContain(
			"Did you mean one of these?\n  cf observability tail --profile work -q\n  cf tunnels tail --profile work -q\n"
		);
	});

	it("treats trailing words as arguments of a command that takes them", () => {
		expect(hint(["zone", "get", "example"])).toMatchObject({
			paths: [["zones", "get"]],
			commandWords: 2,
		});
		expect(hint(["zone", "list", "example"])?.paths).toEqual([]);
		expect(hint(["registrar", "chek", "a.com", "b.com"])?.paths).toEqual([
			["registrar", "check"],
		]);
	});

	it("shows two equally close commands, and none for more", () => {
		expect(hint(["secret", "list"])?.text).toContain(
			"Did you mean one of these?\n  cf secrets-store secrets list\n  cf workers secrets list\n"
		);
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

	it("rebuilds the invocation with arguments, flags, and passthrough", () => {
		const argv = [
			"--profile",
			"work",
			"zone",
			"get",
			"example",
			"--name=a b",
			"--",
			"x y",
		];
		const result = unknownCommandHint({
			words: ["zone", "get", "example", "x y"],
			argv,
			globalFlags,
			metadata,
			platform: "linux",
		});
		expect(result?.text).toContain(
			'  cf zones get example --profile work "--name=a b" -- "x y"\n'
		);
		expect(result?.text).toContain('cf cli search "zone get"');
	});

	it("suggests the command alone when yargs rewrote a positional", () => {
		const result = unknownCommandHint({
			words: ["zone", "get", "31"],
			argv: ["zone", "get", "0x1f"],
			globalFlags,
			metadata,
		});
		expect(result?.text).toContain("Did you mean?\n  cf zones get\n");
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
