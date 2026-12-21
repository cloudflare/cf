/** Emits a command's yargs builder: a port of cf's `emit/builder.ts`. */
import {
	hasChoices,
	isBody,
	multipartFileFlagDescription,
	options as optionArgs,
	ownMultipartFlagFields,
	positionals,
	WORKER_ALIASES,
} from "../args.js";
import { kebab, obj, quote, stringify, type Value } from "../js.js";
import { type Ctx, escapeSingle } from "./index.js";

function option(fields: [string, Value | undefined][]) {
	const map = obj();
	for (const [k, v] of fields) {
		if (v !== undefined) {
			map[k] = v;
		}
	}
	return map;
}

/** Rejects a number input's non-finite value, naming the input `label`. */
const coerceFiniteNumber = (name: string, label: string) =>
	`.coerce(${quote(name)}, finiteNumber(${quote(label)}))`;

const quoted = (v: readonly string[]) => v.map((c) => `'${c}'`).join(", ");

const singleLineDescription = (description: string) =>
	description.replace(/[\r\n\u2028\u2029]/g, " ");

/** Matches the plain-text body classification in `wire()`. */
const isPlainTextBody = (op: Ctx["op"]) =>
	op.requestContentTypes.length > 0 &&
	op.requestContentTypes.every((type) => type.startsWith("text/plain"));

export function bodyOptionDescription(op: Ctx["op"]): string {
	if (!isPlainTextBody(op)) {
		return "Raw JSON request body (bypasses individual flags)";
	}
	return (
		op.requestBodyDescription || "Plain-text request body (without JSON quotes)"
	);
}

/** `generateBuilderLines`. */
export function builderLines(ctx: Ctx, parser = "yargs"): string[] {
	const d = ctx.derived;
	const op = ctx.op;
	const positional = positionals(d);
	const options = optionArgs(d);
	const declarations = obj();
	const positionLines = [parser];
	const lines: string[] = [];
	for (const arg of positional) {
		positionLines.push(`      .positional('${kebab(arg.name)}', {`);
		positionLines.push(
			`        type: '${arg.type === "number" || arg.type === "boolean" ? arg.type : "string"}',`
		);
		if (arg.type === "array") {
			positionLines.push("        array: true,");
		}
		const base = escapeSingle(arg.description);
		const desc = arg.isZone ? `${base} (or use --zone flag)` : base;
		positionLines.push(`        description: '${desc}',`);
		if (arg.default !== undefined) {
			positionLines.push(
				`        defaultDescription: ${quote(stringify(arg.default))},`
			);
		}
		if (arg.required && !arg.isZone && !arg.isWorkerName) {
			positionLines.push("        demandOption: true,");
		}
		positionLines.push("      })");
		if (arg.deprecated) {
			positionLines.push(`.deprecateOption('${kebab(arg.name)}')`);
		}
		if (arg.type === "number") {
			const name = kebab(arg.name);
			positionLines.push(coerceFiniteNumber(name, `<${name}>`));
		}
	}
	for (const arg of options) {
		const name = kebab(arg.name);
		const scalarArray = arg.type === "array";
		const json =
			arg.type === "objectArray" ||
			arg.type === "nestedArray" ||
			arg.type === "objectMap";
		const skipDemand = isBody(arg) && d.hasBody;
		const type =
			scalarArray || json
				? "string"
				: arg.type === "number" || arg.type === "boolean"
					? arg.type
					: "string";
		const demand =
			arg.required && !arg.isZone && !arg.isWorkerName && !skipDemand;
		declarations[name] = option([
			["type", type],
			["array", scalarArray ? true : undefined],
			["alias", arg.isWorkerName ? WORKER_ALIASES : undefined],
			["description", arg.description],
			["deprecated", arg.deprecated || undefined],
			["choices", arg.choices],
			[
				"defaultDescription",
				arg.default === undefined ? undefined : stringify(arg.default),
			],
			["demandOption", demand ? true : undefined],
		]);
		if (type === "number") {
			lines.push(coerceFiniteNumber(name, `--${name}`));
		}
		if (scalarArray && arg.origin.in === "query" && hasChoices(arg)) {
			const commaChoices =
				arg.choices?.filter((value) => value.includes(",")) ?? [];
			const split =
				commaChoices.length > 0
					? `${stringify(commaChoices)}.includes(value) ? [value] : value.split(",")`
					: 'value.split(",")';
			lines.push(
				`.coerce(${stringify(name)}, (values: string[]) => values.flatMap((value) => ${split}))`
			);
		}
		if (arg.isWorkerName && arg.positional) {
			lines.push(`.group(${stringify(name)}, theme.brand('Options'))`);
		}
	}
	declarations["dry-run"] = {
		type: "boolean",
		description: "Validate and show what would happen without executing",
		default: false,
	};
	if (ctx.isDelete) {
		declarations.force = {
			type: "boolean",
			alias: "f",
			description: "Skip confirmation (useful in scripts and CI)",
			default: false,
		};
	}
	if (d.hasBody) {
		const baseDescription = bodyOptionDescription(op);
		const apiDescription = op.requestBodyDescription;
		const desc =
			!apiDescription || isPlainTextBody(op)
				? baseDescription
				: op.requestContentTypes.includes("application/json")
					? `${baseDescription}. ${apiDescription}`
					: apiDescription;
		declarations.body = {
			type: "string",
			description: singleLineDescription(desc),
		};
	}
	if (ctx.outputKind === "binary") {
		declarations.text = {
			type: "boolean",
			description:
				"Decode the response body as UTF-8 text instead of writing raw bytes",
			default: false,
		};
	}
	if (d.hasFileUpload) {
		declarations.file = {
			type: "string",
			description: "Path to a file to upload as the request body",
			allowFile: false,
		};
	}
	for (const { field, flag } of ownMultipartFlagFields(d)) {
		const type =
			field.type === "number"
				? "number"
				: field.type === "boolean"
					? "boolean"
					: "string";
		declarations[flag] = {
			type,
			description: singleLineDescription(field.description),
		};
		if (type === "number") {
			lines.push(coerceFiniteNumber(flag, `--${flag}`));
		}
	}
	for (const { field, flag } of d.multipartFileFields) {
		declarations[flag] = option([
			["type", "string"],
			["array", field.type === "array" ? true : undefined],
			["requiresArg", true],
			["description", multipartFileFlagDescription(field)],
			["allowFile", false],
		]);
	}
	for (const arg of d.args) {
		if (!isBody(arg) || arg.positional) {
			continue;
		}
		const me = kebab(arg.name);
		if (arg.conflicts !== undefined && arg.conflicts.length > 0) {
			lines.push(
				`      .conflicts('${me}', [${quoted(arg.conflicts.map(kebab))}])`
			);
		}
		if (arg.implies !== undefined && arg.implies.length > 0) {
			lines.push(
				`      .implies('${me}', [${quoted(arg.implies.map(kebab))}])`
			);
		}
	}
	const conflictsByFlag: [string, string[]][] = [];
	for (const a of d.args) {
		if (!isBody(a) || a.positional) {
			continue;
		}
		if (a.conflicts !== undefined && a.conflicts.length > 0) {
			const key = kebab(a.name);
			const value = a.conflicts.map(kebab);
			const entry = conflictsByFlag.find(([k]) => k === key);
			if (entry) {
				entry[1] = value;
			} else {
				conflictsByFlag.push([key, value]);
			}
		}
	}
	for (const group of d.optionalParentGroups) {
		if (
			group.groupSetFlags.length === 0 ||
			(group.requiredFlags.length === 1 &&
				group.groupSetFlags.length === 1 &&
				group.requiredFlags[0] === group.groupSetFlags[0])
		) {
			continue;
		}
		const set = `[${quoted(group.groupSetFlags)}]`;
		const required = `[${quoted(group.requiredFlags)}]`;
		const prefix = `${group.parentName}-`;
		const groupFlags = group.groupSetFlags.every((flag) =>
			flag.startsWith(prefix)
		)
			? `any --${prefix}* flag`
			: `one of ${group.groupSetFlags.map((flag) => `--${flag}`).join(", ")}`;
		const pairs = group.requiredFlags
			.map((f): [string, string[]] => [
				f,
				conflictsByFlag.find(([k]) => k === f)?.[1] ?? [],
			])
			.filter(([, c]) => c.length > 0);
		lines.push("      .check((argv) => {");
		lines.push(
			`        const groupSet = ${set}.some((k) => argv[k] !== undefined);`
		);
		lines.push("        if (!argv.body && groupSet) {");
		if (pairs.length === 0) {
			lines.push(
				`          const missing = ${required}.filter((k) => argv[k] === undefined);`
			);
		} else {
			const map = pairs.map(([f, c]) => `'${f}': [${quoted(c)}]`).join(", ");
			lines.push(
				`          const requiredConflicts: Record<string, string[]> = { ${map} };`
			);
			lines.push(
				`          const missing = ${required}.filter((k) => argv[k] === undefined && !(requiredConflicts[k] ?? []).some((x) => argv[x] !== undefined));`
			);
		}
		lines.push("          if (missing.length > 0) {");
		lines.push(
			`            throw new Error(\`\${missing.map((m) => '--' + m).join(', ')} \${missing.length === 1 ? 'is' : 'are'} required when ${groupFlags} is set\`);`
		);
		lines.push("          }");
		lines.push("        }");
		lines.push("        return true;");
		lines.push("      })");
	}
	return [
		`commandOptions(${positionLines.join("\n")}, {`,
		...Object.entries(declarations).map(
			([name, definition]) => `${quote(name)}:${stringify(definition)},`
		),
		"})",
		...lines,
	];
}
