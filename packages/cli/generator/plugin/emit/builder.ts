/** Emits a command's yargs builder: a port of cf's `emit/builder.ts`. */
import {
	fileFormat,
	hasChoices,
	isBody,
	multipartFileFlagDescription,
	optionDefaults,
	options as optionArgs,
	positionals,
	WORKER_ALIASES,
} from "../args.js";
import { kebab, obj, stringify, type Value } from "../js.js";
import { type Ctx, escapeSingle } from "./index.js";

function option(name: string, fields: [string, Value | undefined][]): string {
	const map = obj();
	for (const [k, v] of fields) {
		if (v !== undefined) {
			map[k] = v;
		}
	}
	return `.option('${name}', ${stringify(map)})`;
}

const quoted = (v: readonly string[]) => v.map((c) => `'${c}'`).join(", ");

export const JSON_BODY_DESCRIPTION =
	"Raw JSON request body (bypasses individual flags)";

/** Matches the plain-text body classification in `wire()`. */
export const isPlainTextBody = (op: Ctx["op"]) =>
	op.requestContentTypes.length > 0 &&
	op.requestContentTypes.every((type) => type.startsWith("text/plain"));

export function bodyOptionDescription(op: Ctx["op"]): string {
	if (
		op.requestBodyDescription !== undefined &&
		op.requestBodyDescription !== ""
	) {
		return op.requestBodyDescription;
	}
	return isPlainTextBody(op)
		? "Plain-text request body (without JSON quotes)"
		: JSON_BODY_DESCRIPTION;
}

/** `generateBuilderLines`. */
export function builderLines(ctx: Ctx): string[] {
	const d = ctx.derived;
	const op = ctx.op;
	const positional = positionals(d);
	const options = optionArgs(d);
	const defaults = optionDefaults(d, op);
	const lines: string[] = [];
	for (const arg of positional) {
		lines.push(`      .positional('${kebab(arg.name)}', {`);
		lines.push(
			`        type: '${arg.type === "number" || arg.type === "boolean" ? arg.type : "string"}',`
		);
		if (arg.type === "array") {
			lines.push("        array: true,");
		}
		const base = escapeSingle(arg.description);
		const desc = arg.isZone ? `${base} (or use --zone flag)` : base;
		lines.push(`        description: '${desc}',`);
		if (arg.required && !arg.isZone && !arg.isWorkerName) {
			lines.push("        demandOption: true,");
		}
		lines.push("      })");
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
		lines.push(
			option(name, [
				["type", type],
				["array", scalarArray ? true : undefined],
				["alias", arg.isWorkerName ? WORKER_ALIASES : undefined],
				["description", arg.description],
				["choices", arg.choices],
				["default", defaults.get(arg.name)],
				["demandOption", demand ? true : undefined],
			])
		);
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
		// Resolve `@file` before yargs validates `choices` against the value,
		// so the handler gets the file's contents without reading it twice.
		// A choice that itself starts with `@`, such as an `@cf/...` model,
		// is taken literally rather than read as a file.
		if (arg.fromFile !== undefined && hasChoices(arg)) {
			const atChoices =
				arg.choices?.filter((value) => value.startsWith("@")) ?? [];
			const resolve = `resolveFileToken(value, ${stringify(name)}, ${fileFormat(arg)})`;
			const body =
				atChoices.length > 0
					? `${stringify(atChoices)}.includes(value) ? value : ${resolve}`
					: resolve;
			lines.push(`.coerce(${stringify(name)}, (value) => ${body})`);
		}
	}
	lines.push(
		`.option("dry-run", {"type":"boolean","description":"Validate and show what would happen without executing","default":false})`
	);
	if (ctx.isDelete) {
		lines.push(
			`.option("force", {"type":"boolean","alias":"f","description":"Skip confirmation (useful in scripts and CI)","default":false})`
		);
	}
	if (d.hasBody) {
		const desc = bodyOptionDescription(op);
		lines.push("      .option('body', {");
		lines.push("        type: 'string',");
		lines.push(`        description: '${escapeSingle(desc)}',`);
		lines.push("      })");
	}
	if (ctx.outputKind === "binary") {
		lines.push(
			`.option("text", {"type":"boolean","description":"Decode the response body as UTF-8 text instead of writing raw bytes","default":false})`
		);
	}
	if (d.hasFileUpload) {
		lines.push(
			`.option("file", {"type":"string","description":"Path to a file to upload as the request body"})`
		);
	}
	for (const { field, flag } of d.multipartFlagFields) {
		if ([...options, ...positional].some((a) => kebab(a.name) === flag)) {
			continue;
		}
		const type =
			field.type === "number"
				? "number"
				: field.type === "boolean"
					? "boolean"
					: "string";
		lines.push(`      .option('${flag}', {`);
		lines.push(`        type: '${type}',`);
		lines.push(`        description: '${escapeSingle(field.description)}',`);
		lines.push("      })");
	}
	for (const { field, flag } of d.multipartFileFields) {
		lines.push(
			option(flag, [
				["type", "string"],
				["array", field.type === "array" ? true : undefined],
				["requiresArg", field.type === "array" ? true : undefined],
				["description", multipartFileFlagDescription(field)],
			])
		);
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
	return lines;
}
