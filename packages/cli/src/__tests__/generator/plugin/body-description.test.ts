import { stripTypeScriptTypes } from "node:module";
import { Script } from "node:vm";
import { beforeAll, expect, it } from "vite-plus/test";
import yargs, { type CommandModule } from "yargs";
import { markFilePathOptions } from "../../../lib/file-options.js";
import { generateFiles } from "../../helpers/cli-plugin.js";
import type { CommandMeta } from "../../../lib/command-meta.js";

const JSON_BODY = "Raw JSON request body (bypasses individual flags)";
const API_BODY = "Omitted fields keep their current values.";
const PLAIN = "Send the workflow name as plain text, without JSON quotes.";
const PLAIN_BODY = "Plain-text request body (without JSON quotes)";

const plainTextVariants = [
	{ name: "plain-text", contentTypes: ["text/plain"] },
	{ name: "with-charset", contentTypes: ["text/plain;charset=UTF-8"] },
	{
		name: "both-plain-text-types",
		contentTypes: ["text/plain", "text/plain; charset=UTF-8"],
	},
];
const descriptions = [
	{ name: "provided", description: PLAIN, expected: PLAIN },
	{ name: "missing", description: undefined, expected: PLAIN_BODY },
	{ name: "empty", description: "", expected: PLAIN_BODY },
];
const cases = [
	...plainTextVariants.flatMap(({ name, contentTypes }) =>
		descriptions.map(({ name: variant, description, expected }) => ({
			name: `${name}-${variant}`,
			contentTypes,
			description,
			expected,
		}))
	),
	...[
		{ name: "json", contentTypes: ["application/json"] },
		{ name: "binary", contentTypes: ["application/octet-stream"] },
		{
			name: "text-then-json",
			contentTypes: ["text/plain", "application/json"],
		},
		{
			name: "json-then-text",
			contentTypes: ["application/json", "text/plain"],
		},
	].map((variant) => ({
		...variant,
		description: API_BODY,
		expected: JSON_BODY,
		expectedHelp: variant.contentTypes.includes("application/json")
			? `${JSON_BODY}. ${API_BODY}`
			: API_BODY,
	})),
	{
		name: "no-content-types",
		contentTypes: [],
		description: PLAIN,
		expected: undefined,
	},
];

let files: Map<string, string>;
let commands: CommandMeta[];
beforeAll(() => {
	files = generateFiles({
		openapi: "3.0.3",
		info: { title: "Body descriptions", version: "1" },
		paths: Object.fromEntries(
			cases.map(({ name, contentTypes, description }) => [
				`/things/${name}`,
				{
					put: {
						"x-fern-sdk-group-name": "things",
						"x-fern-sdk-method-name": name,
						summary: "Update a thing",
						requestBody: {
							required: true,
							...(description === undefined ? {} : { description }),
							content: Object.fromEntries(
								contentTypes.map((type) => [
									type,
									{ schema: { type: "string" } },
								])
							),
						},
						responses: { "200": { description: "OK" } },
					},
				},
			])
		),
	});
	({ commands } = JSON.parse(files.get("_meta/commands.json") ?? "") as {
		commands: CommandMeta[];
	});
});

it.each(cases)(
	"emits the expected --body description for $name",
	async (testCase) => {
		const { name, expected } = testCase;
		const metadata = commands.find(
			(command) => command.command === `cf things ${name}`
		);
		expect(metadata).toBeDefined();
		const body = metadata?.options.find((option) => option.name === "body");
		expect(body?.description).toBe(expected);
		const source = stripTypeScriptTypes(files.get(`things/${name}.ts`) ?? "")
			.replace(/^import[\s\S]*?;\n/gm, "")
			.replace("export default command;", "command;");
		const command = new Script(source).runInNewContext({
			markFilePathOptions,
		}) as CommandModule;
		const help = await yargs([name]).command(command).wrap(null).getHelp();
		if (expected === undefined) {
			expect(body).toBeUndefined();
			expect(help).not.toContain("--body");
		} else {
			expect(help).toContain(
				"expectedHelp" in testCase ? testCase.expectedHelp : expected
			);
			if (expected === PLAIN_BODY) {
				expect(help).not.toContain(JSON_BODY);
			}
		}
	}
);
