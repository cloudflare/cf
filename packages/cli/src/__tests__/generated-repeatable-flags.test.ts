import { describe, expect, it } from "vite-plus/test";
import type { CommandMeta } from "../lib/metadata.js";

const { default: commandsFile } = await import(
	"../commands/_generated/_meta/commands.json",
	{ with: { type: "json" } }
);
const { default: schemasFile } = await import(
	"../commands/_generated/_meta/schemas.json",
	{ with: { type: "json" } }
);

const commands = commandsFile.commands as CommandMeta[];
const schemas = schemasFile.schemas as Record<
	string,
	{ queryParams: { name: string; flag?: string; type: string }[] }
>;

function option(command: string, name: string) {
	return commands
		.find((c) => c.command === command)
		?.options.find((o) => o.name === name);
}

describe("generated repeatable flags", () => {
	it.each([
		["cf o11y config effective get", "tag"],
		["cf zero-trust casb findings instances list", "asset-ids"],
		["cf browser-run batch create", "formats"],
		[
			"cf organization-policies default-deny replace",
			"initial-excluded-account-ids",
		],
	])("marks %s --%s as an array", (command, name) => {
		expect(option(command, name)).toMatchObject({
			type: "string",
			array: true,
		});
	});

	it("marks every array query parameter's flag as an array", () => {
		const unmarked: string[] = [];
		for (const command of commands) {
			const key = command.fullPath.join(" ");
			for (const param of schemas[key]?.queryParams ?? []) {
				if (param.type !== "array" || param.flag === undefined) {
					continue;
				}
				const meta = command.options.find((o) => o.name === param.flag);
				if (meta !== undefined && meta.array !== true) {
					unmarked.push(`${command.command} --${param.flag}`);
				}
			}
		}
		expect(unmarked).toEqual([]);
	});
});
