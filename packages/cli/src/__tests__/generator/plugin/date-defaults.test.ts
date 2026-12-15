import { beforeAll, describe, expect, it } from "vite-plus/test";
import { generateFiles } from "../../helpers/cli-plugin.js";
import type { CommandMeta } from "../../../lib/command-meta.js";

const valid = {
	"date-utc": { format: "date-time", default: "2030-01-02T02:20:00Z" },
	"date-offset": {
		format: "date-time",
		default: "2030-01-02T02:20:00.5+05:30",
	},
	day: { format: "date", default: "2028-02-29" },
};

const invalid = {
	"date-prose": { format: "date-time", default: "Now + 30 minutes" },
	"date-day": { format: "date-time", default: "2026-02-31T02:20:00Z" },
	"date-hour": { format: "date-time", default: "2026-01-02T25:00:00Z" },
	"date-minute": { format: "date-time", default: "2026-01-02T02:61:00Z" },
	"date-zone": { format: "date-time", default: "2026-01-02T02:20:00+99:99" },
	"day-prose": { format: "date", default: "today" },
	"day-leap": { format: "date", default: "2026-02-29" },
	"day-month": { format: "date", default: "2026-13-01" },
	"date-number": { format: "date-time", default: 30 },
	"date-boolean": { format: "date-time", default: false },
};

const timestamp = { $ref: "#/components/schemas/Timestamp" };

/** Date fields whose format is behind a reference, null, or `allOf`. */
const composed = {
	"date-all-of": {
		allOf: [{ type: "string", format: "date-time" }],
		default: "Now + 30 minutes",
	},
	"date-all-of-pair": {
		allOf: [
			{ type: "string", format: "date-time" },
			{ type: "string", minLength: 20 },
		],
		default: "Now + 30 minutes",
	},
	"date-nullable-ref": {
		nullable: true,
		allOf: [timestamp],
		default: "Now + 30 minutes",
	},
	"date-any-of-null": {
		anyOf: [timestamp, { type: "string", nullable: true, enum: [null] }],
		default: "Now + 30 minutes",
	},
};

const properties = {
	...Object.fromEntries(
		Object.entries({ ...valid, ...invalid }).map(([name, schema]) => [
			name,
			{ type: "string", ...schema },
		])
	),
	...composed,
};

let command: CommandMeta;
let code: string;
beforeAll(() => {
	const files = generateFiles({
		openapi: "3.0.3",
		info: { title: "Date defaults", version: "1" },
		components: {
			schemas: { Timestamp: { type: "string", format: "date-time" } },
		},
		paths: {
			"/things": {
				post: {
					"x-fern-sdk-group-name": "things",
					"x-fern-sdk-method-name": "create",
					summary: "Create a thing",
					requestBody: {
						content: {
							"application/json": { schema: { type: "object", properties } },
						},
					},
					responses: {
						"200": {
							description: "OK",
							content: { "application/json": { schema: { type: "object" } } },
						},
					},
				},
			},
		},
	});
	const metadata = JSON.parse(files.get("_meta/commands.json") ?? "") as {
		commands: CommandMeta[];
	};
	const found = metadata.commands.find((c) => c.command === "cf things create");
	const source = files.get("things/create.ts");
	if (found === undefined || source === undefined) {
		throw new Error("Missing generated things create command");
	}
	command = found;
	code = source;
});

function defaults(flag: string): unknown[] {
	const option = command.options.find((o) => o.name === flag);
	const match = code.match(
		new RegExp(`\\.option\\('${flag}', (\\{[^\\n]*\\})\\)`)
	);
	expect(option, `metadata for --${flag}`).toBeDefined();
	expect(match, `builder for --${flag}`).not.toBeNull();
	const builder = JSON.parse(match?.[1] ?? "") as Record<string, unknown>;
	return [option?.default, builder.default];
}

describe("date and date-time body defaults", () => {
	it.each(Object.entries(valid))(
		"keeps the RFC 3339 default of --%s",
		(flag, schema) => {
			expect(defaults(flag)).toEqual([schema.default, schema.default]);
		}
	);

	it.each(Object.keys({ ...invalid, ...composed }))(
		"drops the default of --%s that is not RFC 3339",
		(flag) => {
			expect(defaults(flag)).toEqual([undefined, undefined]);
		}
	);
});
