/** Emits a command's handler and its imports: a port of cf's `emit/handler/`. */
import {
	ACCOUNT_PATH_PARAMS,
	accountOrZoneLocal,
	type Arg,
	bodyOptions,
	bodyPath,
	hasNumberInputs,
	headerArgs,
	isBody,
	isPath,
	pathParamReadKey,
	positionals,
	queryArgs,
	requiredBooleanBodyLiteral,
	ZONE_PATH_PARAMS,
} from "../args.js";
import {
	codeUnitCompare,
	isIdentifier,
	kebab,
	pushUnique,
	quote,
	setEntry,
	stringify,
} from "../js.js";
import * as sdk from "./sdk.js";
import {
	argLocalIdent,
	argvKey,
	type Ctx,
	emitRawTail,
	escapeSingle,
	escapeTemplate,
	formatOutputCall,
	substitutePath,
	wrapAwait,
} from "./index.js";
import type { OperationInfo } from "../operation.js";

const HEADERS_GUARDED = "Object.keys(headers).length > 0 ? headers : undefined";
const QS_FROM_PARAMS =
	"new URLSearchParams(Object.entries(queryParams).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)])).toString()";

function renderOpts(fields: [string, string, boolean][]): string {
	const parts = fields
		.filter(([, , omit]) => !omit)
		.map(([k, v]) => `${k}: ${v}`);
	return `{ ${parts.join(", ")} }`;
}

function requestApi(ctx: Ctx, url: string, opts: string): string {
	const method = quote(ctx.op.method.toUpperCase());
	return opts === ""
		? `requestApi<unknown>(client, ${method}, ${url})`
		: `requestApi<unknown>(client, ${method}, ${url}, ${opts})`;
}

/**
 * A request a handler makes: the call that sends it, and the call that shows
 * it instead for `--dry-run`. Both take the same arguments.
 */
interface Call {
	send: string;
	preview: string;
}

/** A passthrough request. */
function apiCall(ctx: Ctx, url: string, opts: string): Call {
	const method = quote(ctx.op.method.toUpperCase());
	const preview = `previewApiRequest(client, ${method}, ${url}, ${opts === "" ? "{}" : opts}, ${dryRunSpec(ctx)})`;
	return { send: requestApi(ctx, url, opts), preview };
}

/** A typed request, with the arguments from `sdk.typedArgs` or `sdk.bodyArgs`. */
function typedCall(ctx: Ctx, args: string): Call {
	return {
		send:
			args === ""
				? "client.send(operation)"
				: `client.send(operation, ${args})`,
		preview: `client.preview(operation, ${args === "" ? "{}" : args}, ${dryRunSpec(ctx)})`,
	};
}

/**
 * Makes `call`'s request and keeps the response in `result`; see
 * `beforeSendLines` for `--dry-run` and confirmation.
 */
function resultLines(ctx: Ctx, indent: string, call: Call): string[] {
	return [
		...beforeSendLines(ctx, indent, call.preview),
		`${indent}const result = ${wrapAwait(ctx, call.send)};`,
	];
}

const acceptsJson = (ctx: Ctx) =>
	ctx.op.requestContentTypes.includes("application/json");

/** `emitHandler`. */
export function handler(ctx: Ctx): string[] {
	const lines = prelude(ctx);
	lines.push(...requiredBody(ctx));
	const prompts = bodyPrompts(ctx);
	if (prompts.length > 0) {
		lines.push(
			"      const resolveRequiredFields = async (): Promise<void> => {"
		);
		lines.push(...prompts.map((line) => `  ${line}`));
		lines.push("      };");
	}
	lines.push(...preparsedBody(ctx));
	lines.push(...auth(ctx));
	lines.push(...multipart(ctx));
	lines.push(...fileUpload(ctx));
	lines.push(...bodyBypass(ctx));
	if (prompts.length > 0) {
		lines.push("      await resolveRequiredFields();");
	}
	if (ctx.derived.hasBodyParams) {
		lines.push(...bodyAssembly(ctx));
	} else {
		lines.push(...plainCall(ctx));
	}
	return lines;
}

function prelude(ctx: Ctx): string[] {
	const lines: string[] = [];
	if (ctx.needsWorkerName) {
		const read = ctx.firstPositionalIsWorkerName
			? argvKey(kebab((positionals(ctx.derived)[0] as Arg).name))
			: 'argv["worker"]';
		lines.push(
			`      const scriptName = await getWorkerName({ scriptName: ${read}, quiet: argv["quiet"] as boolean | undefined });`
		);
		lines.push(`      ${read} = scriptName;`);
	}
	if (ctx.hasParams) {
		lines.push("");
		lines.push("      const queryParams: Record<string, unknown> = {");
		for (const a of queryArgs(ctx.derived)) {
			if (a.origin.in === "query") {
				lines.push(`        '${a.origin.name}': ${argvKey(a.name)},`);
			}
		}
		lines.push("      };");
	}
	if (ctx.hasHeaders) {
		lines.push("");
		lines.push("      const headers: Record<string, string> = {};");
		for (const a of headerArgs(ctx.derived)) {
			if (a.origin.in === "header") {
				const read = argvKey(a.name);
				lines.push(
					`      if (${read} !== undefined) headers['${a.origin.name}'] = String(${read});`
				);
			}
		}
	}
	const fields = ctx.derived.args.filter(isBody);
	// A required body previously supplied through --body still needs explicit
	// input when its only fields become optional JSON map flags.
	if (
		ctx.op.requestBodyMandatory &&
		ctx.derived.hasBodyParams &&
		fields.every((arg) => arg.type === "objectMap" && !arg.required)
	) {
		const missing = [
			"argv.body",
			...(ctx.derived.hasFileUpload ? ["argv.file"] : []),
			...fields.map((a) => argvKey(a.name)),
		]
			.map((read) => `${read} === undefined`)
			.join(" && ");
		const flags = fields.map((arg) => `--${arg.name}`).join(", ");
		lines.push(`      if (${missing}) {`);
		lines.push(
			`        throw new Error(${quote(`--body is required unless at least one JSON map flag is provided (${flags}).`)});`
		);
		lines.push("      }");
	}
	return lines;
}

function parseBodyExpression(ctx: Ctx): string {
	const maps = bodyOptions(ctx.derived)
		.filter((arg) => arg.type === "objectMap" && arg.required)
		.map((arg) => ({ path: bodyPath(arg) ?? [], flag: arg.name }));
	const args = ["argv.body"];
	if (maps.length > 0 || ctx.op.maxItems !== undefined) {
		args.push(stringify(maps));
	}
	if (ctx.op.maxItems !== undefined) {
		args.push(String(ctx.op.maxItems));
	}
	const parsed = `parseBody(${args.join(", ")})`;
	const positional = bodyFieldArgs(ctx);
	if (positional.length === 0) {
		return validateBooleanBodyLiterals(ctx, parsed);
	}
	const values = positional.map(
		([arg, field]) =>
			`{ name: ${quote(arg.name)}, field: ${quote(field)}, value: ${bodyArgValue(arg, argvKey(arg.name))} }`
	);
	return validateBooleanBodyLiterals(
		ctx,
		`mergeBodyPositionals(${parsed}, [${values.join(", ")}])`
	);
}

function validateBooleanBodyLiterals(ctx: Ctx, body: string): string {
	const literals = ctx.op.requiredBooleanBodyLiterals;
	return literals && Object.keys(literals).length > 0
		? `requireBooleanBodyLiterals(${body}, ${stringify(literals)})`
		: body;
}

/** A multipart-only operation appends `--body` to its form as given. */
const multipartTakesBody = (ctx: Ctx) =>
	ctx.derived.multipart !== undefined &&
	!ctx.op.requestContentTypes.includes("application/octet-stream");

/**
 * `--body` is parsed once, before auth and any confirmation prompt, so a bad
 * body fails before anything else happens; `bodyBypass` sends the result.
 */
const parsesBodyEarly = (ctx: Ctx) =>
	ctx.derived.hasBody && acceptsJson(ctx) && !multipartTakesBody(ctx);

function preparsedBody(ctx: Ctx): string[] {
	if (!parsesBodyEarly(ctx)) {
		return [];
	}
	const earlierBranchReads = [
		...ctx.derived.multipartFlagFields.map(
			({ flag }) => `${argvKey(flag)} !== undefined`
		),
		...ctx.derived.multipartFileFields.map(
			({ flag }) => `${argvKey(flag)} !== undefined`
		),
		...(ctx.derived.hasFileUpload ? ["argv.file !== undefined"] : []),
	];
	const read = `argv.body !== undefined ? ${parseBodyExpression(ctx)} : undefined`;
	const parsed =
		earlierBranchReads.length === 0
			? read
			: `(${earlierBranchReads.join(" || ")}) ? undefined : ${read}`;
	return [`      const parsedBody = ${parsed};`];
}

function preservedBodyPaths(ctx: Ctx): string {
	const paths = bodyOptions(ctx.derived)
		.filter((arg) => arg.type === "objectMap")
		.map((arg) => bodyPath(arg) ?? []);
	const emptyFields = ctx.op.requiredObjectBodyFields ?? [];
	return emptyFields.length > 0
		? `, ${stringify(paths)}, ${stringify(emptyFields)}`
		: paths.length > 0
			? `, ${stringify(paths)}`
			: "";
}

function sensitiveBodyPaths(ctx: Ctx): string[][] {
	return (
		ctx.op.bodySensitivePaths ??
		ctx.op.bodyParams.filter((p) => p.sensitive).map((p) => [...p.apiFieldPath])
	);
}

function dryRunCommand(ctx: Ctx): string {
	const command = ["cf", ctx.resource];
	if (ctx.group !== undefined && ctx.group !== "") {
		command.push(ctx.group.replaceAll("/", " "));
	}
	command.push(ctx.method.name);
	return command.filter((c) => c !== "").join(" ");
}

/**
 * What a handler does before it sends a request: with `--dry-run`, shows the
 * request with `preview` and returns; otherwise asks a destructive command's
 * confirmation, and returns if it's declined.
 */
export function beforeSendLines(
	ctx: Ctx,
	indent: string,
	preview: string
): string[] {
	return [
		`${indent}if (argv.dryRun) {`,
		`${indent}  await ${preview};`,
		`${indent}  return;`,
		`${indent}}`,
		...(ctx.isDelete ? confirmLines(ctx, indent) : []),
	];
}

/**
 * What the dry run shows besides the request: the command, the path template
 * and the flag each path parameter came from, and the body paths to redact.
 */
export function dryRunSpec(ctx: Ctx): string {
	const pathParams = ctx.allPathParamNames
		.filter((name) => !ACCOUNT_PATH_PARAMS.includes(name))
		.map(
			(name) =>
				`${quote(name)}: ${quote(pathParamReadKey(ctx.derived.args, name))}`
		);
	const fields = [
		`command: ${quote(dryRunCommand(ctx))}`,
		`path: ${quote(ctx.op.path)}`,
		`pathParams: { ${pathParams.join(", ")} }`,
	];
	if (ctx.hasParams) {
		fields.push("query: true");
	}
	const sensitive = sensitiveBodyPaths(ctx);
	if (sensitive.length > 0) {
		fields.push(`sensitiveBodyPaths: ${stringify(sensitive)}`);
	}
	return `{ ${fields.join(", ")} }`;
}

/** How `auth` picks an account-or-zone command's scope, as its help says it. */
export const ACCOUNT_OR_ZONE_HELP =
	"Runs against your account. Pass --zone to run against a zone instead. CLOUDFLARE_ZONE_ID is ignored.";

function auth(ctx: Ctx): string[] {
	// A dry run needs no credentials: it doesn't authenticate, select or
	// provision an account, or look up a zone name.
	const accountId = "await getAccountId({ dryRun: argv.dryRun })";
	const zoneOptions = "{ quiet: argv.quiet, dryRun: argv.dryRun }";
	const lines = ["      const client = await createCommandClient(argv);"];
	if (ctx.hasAccountOrZoneScope) {
		lines.push(
			'      const accountOrZone = argv.zone === undefined ? "accounts" : "zones";'
		);
		lines.push('      const accountOrZoneId = accountOrZone === "zones"');
		lines.push(
			`        ? await getZoneId({ zone: argv.zone }, client, ${zoneOptions})`
		);
		lines.push(`        : argv.local ? LOCAL_ACCOUNT_ID : ${accountId};`);
		lines.push('      if (accountOrZone === "zones") {');
		lines.push("        argv.zoneId = accountOrZoneId;");
		lines.push("      } else {");
		lines.push("        argv.accountId = accountOrZoneId;");
		lines.push("      }");
	} else if (ctx.needsAccountId) {
		lines.push(
			`      const accountId = argv.local ? LOCAL_ACCOUNT_ID : ${accountId};`
		);
		lines.push("      argv.accountId = accountId;");
	}
	if (ctx.needsZoneId && !ctx.hasAccountOrZoneScope) {
		if (ctx.firstPositionalIsZone) {
			const pos = positionals(ctx.derived)[0] as Arg;
			const local = argLocalIdent(pos.name);
			const read = argvKey(pos.name);
			lines.push(
				`      const ${local} = await getZoneId({ zone: argv.zone, zoneId: ${read} }, client, ${zoneOptions});`
			);
			lines.push(`      ${read} = ${local};`);
		} else {
			lines.push(
				`      const zoneId = await getZoneId({ zone: argv.zone }, client, ${zoneOptions});`
			);
			lines.push("      argv.zoneId = zoneId;");
		}
	}
	return lines;
}

function confirmLines(ctx: Ctx, indent: string): string[] {
	const warning =
		ctx.requireConfirmation ??
		(ctx.needsWorkerName
			? "This permanently deletes the resource."
			: undefined);
	const message =
		warning === undefined
			? undefined
			: escapeTemplate(warning) +
				(ctx.needsWorkerName ? " Worker: ${scriptName}." : "");
	const opts =
		message !== undefined
			? `{ force: Boolean(argv.force), message: \`${message}\` }`
			: "{ force: Boolean(argv.force) }";
	return [
		`${indent}if (!(await confirmDelete(${opts}))) {`,
		`${indent}  return;`,
		`${indent}}`,
	];
}

function uploadRequestUrl(ctx: Ctx, lines: string[]): string {
	if (!ctx.hasParams) {
		return `\`${ctx.resolvedRequestPath}\``;
	}
	const joined = ctx.op.wire.joined;
	const args = joined.length
		? `Object.entries(queryParams), ${stringify(joined)}`
		: "Object.entries(queryParams)";
	lines.push(`        const qs = queryString(${args});`);
	return `\`${ctx.resolvedRequestPath}\${qs ? '?' + qs : ''}\``;
}

function multipartGuard(ctx: Ctx): string | undefined {
	const d = ctx.derived;
	if (d.multipart === undefined) {
		return undefined;
	}
	const checks = [
		...d.multipartFlagFields.map((f) => argvKey(f.flag)),
		...d.multipartFileFields.map((f) => argvKey(f.flag)),
	].map((read) => `${read} !== undefined`);
	if (multipartTakesBody(ctx)) {
		checks.unshift("(argv.file !== undefined)", "(argv.body !== undefined)");
	}
	return checks.length > 0 ? checks.join(" || ") : undefined;
}

function emitsFileUpload(ctx: Ctx): boolean {
	return (
		ctx.derived.hasFileUpload &&
		(ctx.derived.multipart === undefined ||
			ctx.op.requestContentTypes.includes("application/octet-stream"))
	);
}

/**
 * The content type `fileUpload` sends `--file` as, or `undefined` when it
 * emits no branch because `multipart` handles `--file`.
 */
function fileUploadType(ctx: Ctx): string | undefined {
	if (!emitsFileUpload(ctx)) {
		return undefined;
	}
	return (
		ctx.op.requestContentTypes.find((c) => c !== "application/json") ??
		"application/octet-stream"
	);
}

function usesUploadQuery(ctx: Ctx): boolean {
	return (
		ctx.hasParams && (emitsFileUpload(ctx) || multipartGuard(ctx) !== undefined)
	);
}

function multipart(ctx: Ctx): string[] {
	const d = ctx.derived;
	const info = d.multipart;
	const guard = multipartGuard(ctx);
	if (info === undefined || guard === undefined) {
		return [];
	}
	const payload = info.payloadField ?? "file";
	const lines = [
		"",
		`      if (${guard}) {`,
		"        const formData = new FormData();",
		"        if (argv.file !== undefined) {",
		`          formData.append('${payload}', readFileForFlagAsPart(argv.file));`,
		"        } else if (argv.body !== undefined) {",
		`          formData.append('${payload}', argv.body);`,
		"        }",
	];
	for (const { field, flag } of d.multipartFlagFields) {
		const read = argvKey(flag);
		if (field.type === "object" || field.type === "array") {
			lines.push(`        if (${read} !== undefined) {`);
			lines.push(`          const v = ${read};`);
			lines.push(
				`          formData.append(${quote(field.name)}, typeof v === 'string' ? v : JSON.stringify(v));`
			);
			lines.push("        }");
		} else {
			lines.push(
				`        if (${read} !== undefined) formData.append(${quote(field.name)}, String(${read}));`
			);
		}
	}
	for (const { field, flag } of d.multipartFileFields) {
		const read = argvKey(flag);
		const appendFile = (filePath: string) =>
			`formData.append(${quote(field.name)}, readMultipartFile(${filePath}, ${quote(flag)}));`;
		lines.push(`        if (${read} !== undefined) {`);
		if (field.type === "array") {
			lines.push(
				`          for (const filePath of ${read}) {`,
				`            ${appendFile("filePath")}`,
				"          }"
			);
		} else {
			lines.push(`          ${appendFile(read)}`);
		}
		lines.push("        }");
	}
	const url = uploadRequestUrl(ctx, lines);
	if (ctx.isRawOutput) {
		const parts = ["body: formData"];
		if (ctx.hasHeaders) {
			parts.push(`headers: ${HEADERS_GUARDED}`);
		}
		lines.push(...emitRawTail(ctx, "        ", url, parts));
	} else {
		const opts = renderOpts([
			["body", "formData", false],
			["headers", HEADERS_GUARDED, !ctx.hasHeaders],
		]);
		lines.push(...resultLines(ctx, "        ", apiCall(ctx, url, opts)));
		lines.push(formatOutputCall(ctx, "        "));
		lines.push("        return;");
	}
	lines.push("      }");
	return lines;
}

function fileUpload(ctx: Ctx): string[] {
	const primary = fileUploadType(ctx);
	if (primary === undefined) {
		return [];
	}
	const lines = ["", "      if (argv.file !== undefined) {"];
	const url = uploadRequestUrl(ctx, lines);
	if (primary === "multipart/form-data") {
		const field = ctx.derived.multipart?.payloadField ?? "file";
		lines.push("        const formData = new FormData();");
		lines.push(
			`        formData.append('${field}', readFileForFlagAsPart(argv.file));`
		);
		if (ctx.isRawOutput) {
			const parts = ["body: formData"];
			if (ctx.hasHeaders) {
				parts.push(`headers: ${HEADERS_GUARDED}`);
			}
			lines.push(...emitRawTail(ctx, "        ", url, parts));
		} else {
			const opts = renderOpts([
				["body", "formData", false],
				["headers", HEADERS_GUARDED, !ctx.hasHeaders],
			]);
			lines.push(...resultLines(ctx, "        ", apiCall(ctx, url, opts)));
			lines.push(formatOutputCall(ctx, "        "));
			lines.push("        return;");
		}
	} else if (ctx.isRawOutput) {
		lines.push("        const fileContent = readFileForFlag(argv.file);");
		const parts = ["body: fileContent", `contentType: '${primary}'`];
		if (ctx.hasHeaders) {
			parts.push(`headers: ${HEADERS_GUARDED}`);
		}
		lines.push(...emitRawTail(ctx, "        ", url, parts));
	} else {
		lines.push("        const fileContent = readFileForFlag(argv.file);");
		const ct = ctx.hasHeaders
			? `{ 'Content-Type': '${primary}', ...${HEADERS_GUARDED} }`
			: `{ 'Content-Type': '${primary}' }`;
		const opts = renderOpts([
			["body", "fileContent", false],
			["headers", ct, false],
		]);
		lines.push(...resultLines(ctx, "        ", apiCall(ctx, url, opts)));
		lines.push(formatOutputCall(ctx, "        "));
		lines.push("        return;");
	}
	lines.push("      }");
	return lines;
}

export function bodyBypassUsesRequestApi(ctx: Ctx): boolean {
	if (!ctx.derived.hasBody || ctx.isRawOutput) {
		return false;
	}
	return !(acceptsJson(ctx) && sdk.canEmitTypedJsonBodyCall(ctx));
}

function bodyBypass(ctx: Ctx): string[] {
	if (!ctx.derived.hasBody) {
		return [];
	}
	const op = ctx.op;
	const json = acceptsJson(ctx);
	const rawCt =
		op.requestContentTypes.find((c) => c !== "application/json") ??
		"application/octet-stream";
	// `!== undefined`, as in the dry run: an empty `--body` is input, not absence.
	const lines = ["", "      if (argv.body !== undefined) {"];
	if (parsesBodyEarly(ctx)) {
		// Parsed and validated in `preparsedBody`; not parsed again here.
		lines.push("        const bodyData = parsedBody;");
	} else if (json) {
		lines.push(`        const bodyData = ${parseBodyExpression(ctx)};`);
	} else {
		lines.push("        const bodyData = argv.body;");
	}
	const headerParts = json ? [] : [`'Content-Type': '${rawCt}'`];
	let headerOpt: string | undefined;
	if (ctx.hasHeaders) {
		headerOpt =
			headerParts.length === 0
				? HEADERS_GUARDED
				: `{ ${headerParts.join(", ")}, ...headers }`;
	} else if (headerParts.length > 0) {
		headerOpt = `{ ${headerParts.join(", ")} }`;
	}
	let url = `\`${ctx.resolvedRequestPath}\``;
	if (usesUploadQuery(ctx)) {
		url = uploadRequestUrl(ctx, lines);
	} else if (ctx.hasParams) {
		lines.push(`        const qs = ${QS_FROM_PARAMS};`);
		url = `\`${ctx.resolvedRequestPath}\${qs ? '?' + qs : ''}\``;
	}
	if (ctx.isRawOutput) {
		const parts = json
			? ["body: JSON.stringify(bodyData)", "contentType: 'application/json'"]
			: ["body: bodyData", `contentType: '${rawCt}'`];
		if (ctx.hasHeaders) {
			parts.push(`headers: ${HEADERS_GUARDED}`);
		}
		lines.push(...emitRawTail(ctx, "        ", url, parts));
	} else if (json && sdk.canEmitTypedJsonBodyCall(ctx)) {
		lines.push(
			...resultLines(ctx, "        ", typedCall(ctx, sdk.bodyArgs(ctx)))
		);
		lines.push(formatOutputCall(ctx, "        "));
		lines.push("        return;");
	} else {
		const opts =
			headerOpt !== undefined
				? `{ body: bodyData, headers: ${headerOpt} }`
				: "{ body: bodyData }";
		lines.push(...resultLines(ctx, "        ", apiCall(ctx, url, opts)));
		lines.push(formatOutputCall(ctx, "        "));
		lines.push("        return;");
	}
	lines.push("      }");
	return lines;
}

export function bodyPrompts(ctx: Ctx): string[] {
	const lines: string[] = [];
	if (ctx.derived.hasBodyParams) {
		for (const arg of bodyOptions(ctx.derived)) {
			if (!arg.required) {
				continue;
			}
			const desc = escapeSingle(arg.description);
			const read = argvKey(arg.name);
			const literal = requiredBooleanBodyLiteral(arg, ctx.op);
			if (literal !== undefined) {
				lines.push(`      if (${read} !== ${literal}) {`);
				lines.push(
					`        throw new Error(${quote(`--${arg.name} must be explicitly set to ${literal} (or passed in --body).`)});`
				);
				lines.push("      }");
				continue;
			}
			lines.push(`      if (${read} === undefined) {`);
			if (arg.choices !== undefined && arg.choices.length > 0) {
				const list = arg.choices.map((c) => `'${escapeSingle(c)}'`).join(", ");
				lines.push(
					`        ${read} = await promptForRequiredEnumField('${arg.name}', '${desc}', [${list}] as const);`
				);
			} else if (arg.type === "string") {
				const opts = arg.secret ? ", { kind: 'secret' }" : "";
				lines.push(
					`        ${read} = await promptForRequiredField('${arg.name}', '${desc}'${opts});`
				);
			} else {
				lines.push(
					`        throw new Error('--${arg.name} is required (or pass --body with this field set).');`
				);
			}
			lines.push("      }");
		}
	}
	if (ctx.variantPromptBlock.length > 0) {
		lines.push("");
		lines.push(...ctx.variantPromptBlock);
	}
	return lines;
}

/**
 * The non-path positionals that go into the body, as their argument
 * definitions and API field names.
 */
function bodyFieldArgs(ctx: Ctx): [Arg, string][] {
	const out: [Arg, string][] = [];
	for (const arg of positionals(ctx.derived)) {
		if (isPath(arg) || arg.isZone || arg.isWorkerName) {
			continue;
		}
		const path = bodyPath(arg);
		const field =
			path !== undefined && path.length === 1
				? (path[0] as string)
				: arg.name.replaceAll("-", "_");
		out.push([arg, field]);
	}
	return out;
}

/** `emitBodyArgValue`. */
function bodyArgValue(arg: Arg, read: string): string {
	if (arg.type === "scalarUnion") {
		return `parseScalarValue(${read}, ${quote(arg.name)})`;
	}
	if (arg.type === "objectArray") {
		return `parseObjectArray(${read}, ${quote(arg.name)}${arg.nullable ? ", true" : ""})`;
	}
	if (arg.type === "nestedArray") {
		return `parseNestedArray(${read}, ${quote(arg.name)})`;
	}
	if (arg.type === "objectMap") {
		return `parseJsonMap(${read}, ${quote(arg.name)}${arg.required ? ", true" : ""})`;
	}
	return read;
}

interface Tree {
	value?: string;
	children: [string, Tree][];
}

/** `emitBodyObject`. */
export function bodyObject(ctx: Ctx, indent: string): string[] {
	const root: Tree = { children: [] };
	const add = (segments: readonly string[], value: string) => {
		let node = root;
		for (const segment of segments) {
			let child = node.children.find(([n]) => n === segment)?.[1];
			if (!child) {
				child = { children: [] };
				node.children.push([segment, child]);
			}
			node = child;
		}
		node.value = value;
	};
	for (const arg of bodyOptions(ctx.derived)) {
		const path = bodyPath(arg);
		if (path === undefined) {
			continue;
		}
		add(path, bodyArgValue(arg, argvKey(arg.name)));
	}
	for (const [arg, field] of bodyFieldArgs(ctx)) {
		add([field], bodyArgValue(arg, argvKey(arg.name)));
	}
	for (const field of ctx.op.requiredObjectBodyFields ?? []) {
		if (!root.children.some(([name]) => name === field)) add([field], "{}");
	}
	const emit = (tree: Tree, ind: string): string[] => {
		const lines = ["{"];
		for (const [name, child] of tree.children) {
			const key = isIdentifier(name) ? name : quote(name);
			if (child.children.length === 0) {
				lines.push(`${ind}\t${key}: ${child.value ?? "undefined"},`);
				continue;
			}
			const nestedLines = emit(child, `${ind}\t`);
			lines.push(`${ind}\t${key}: ${nestedLines[0]}`);
			lines.push(...nestedLines.slice(1, nestedLines.length - 1));
			lines.push(`${ind}\t},`);
		}
		lines.push(`${ind}}`);
		return lines;
	};
	return emit(root, indent);
}

export function sdkCallUsesRequestApi(ctx: Ctx): boolean {
	if (ctx.isRawOutput) {
		return false;
	}
	if (ctx.derived.hasBodyParams) {
		return !sdk.canEmitTypedBodyCall(ctx);
	}
	const typed = sdk.canEmitTypedCall(ctx);
	return !bodyUnsatisfiable(ctx, typed) && !typed;
}

/**
 * Whether a command without body flags needs `--body`: its body has a shape
 * to fill in, or is required and has fields, and a typed call can't send it.
 */
function bodyUnsatisfiable(ctx: Ctx, typed: boolean): boolean {
	const d = ctx.derived;
	return (
		d.hasBody && (!d.hasEmptyBody || ctx.op.requestBodyMandatory) && !typed
	);
}

function requiredBody(ctx: Ctx): string[] {
	const d = ctx.derived;
	if (d.hasBodyParams || !bodyUnsatisfiable(ctx, sdk.canEmitTypedCall(ctx))) {
		return [];
	}
	const missing = [
		"argv.body",
		...(d.hasFileUpload ? ["argv.file"] : []),
		...d.multipartFlagFields.map((field) => argvKey(field.flag)),
		...d.multipartFileFields.map((field) => argvKey(field.flag)),
	]
		.map((read) => `${read} === undefined`)
		.join(" && ");
	const message = d.hasFileUpload
		? "--body or --file is required for this command. Pass --body '<value>' or --file path/to/file."
		: "--body is required for this command. Pass --body '<json>'.";
	return [
		`      if (${missing}) {`,
		`        throw new Error(${quote(message)});`,
		"      }",
	];
}

function bodyAssembly(ctx: Ctx): string[] {
	const lines = ["", "      // Assemble request body from individual flags"];
	const typed = sdk.canEmitTypedBodyCall(ctx);
	if (typed) {
		lines.push("      const bodyData = compactBody(");
		const object = bodyObject(ctx, "\t\t");
		object[object.length - 1] += preservedBodyPaths(ctx);
		for (const line of object) {
			lines.push(`        ${line}`);
		}
		lines.push("      );");
	} else {
		const fields = (ctx.op.requiredObjectBodyFields ?? []).map(
			(field) => `${quote(field)}: {}`
		);
		lines.push(
			`      const bodyData: Record<string, unknown> = {${fields.join(", ")}};`
		);
		for (const arg of bodyOptions(ctx.derived)) {
			const path = bodyPath(arg);
			if (path === undefined) {
				continue;
			}
			const p = path.map(quote).join(", ");
			const read = argvKey(arg.name);
			const value = bodyArgValue(arg, read);
			lines.push(
				`      if (${read} !== undefined) setNestedValue(bodyData, [${p}], ${value});`
			);
		}
		for (const [arg, field] of bodyFieldArgs(ctx)) {
			const read = argvKey(arg.name);
			const value = bodyArgValue(arg, read);
			lines.push(
				`      if (${read} !== undefined) bodyData[${quote(field)}] = ${value};`
			);
		}
	}
	if ((ctx.op.bodyUnions?.length ?? 0) > 0) {
		lines.push("      validateBodyUnions(bodyData, bodyUnions);");
	}
	// Like a typed call, which sends a body that needs none of its fields
	// empty, rather than leaving it out.
	const opts = ["body: bodyData"];
	if (ctx.hasHeaders) {
		opts.push(`headers: ${HEADERS_GUARDED}`);
	}
	let url = `\`${ctx.resolvedRequestPath}\``;
	if (ctx.hasParams) {
		lines.push(`      const qs = ${QS_FROM_PARAMS};`);
		url = `\`${ctx.resolvedRequestPath}\${qs ? '?' + qs : ''}\``;
	}
	if (ctx.isRawOutput) {
		const parts = [
			"body: Object.keys(bodyData).length > 0 ? bodyData : undefined",
		];
		if (ctx.hasHeaders) {
			parts.push(`headers: ${HEADERS_GUARDED}`);
		}
		lines.push(...emitRawTail(ctx, "      ", url, parts));
	} else if (typed) {
		lines.push(
			...resultLines(ctx, "      ", typedCall(ctx, sdk.bodyArgs(ctx)))
		);
		lines.push(formatOutputCall(ctx, "      "));
	} else {
		lines.push(
			...resultLines(ctx, "      ", apiCall(ctx, url, `{ ${opts.join(", ")} }`))
		);
		lines.push(formatOutputCall(ctx, "      "));
	}
	return lines;
}

function plainCall(ctx: Ctx): string[] {
	const d = ctx.derived;
	const lines = [""];
	const typed = sdk.canEmitTypedCall(ctx);
	const unsatisfiable = bodyUnsatisfiable(ctx, typed);
	if (ctx.isRawOutput) {
		let url = `\`${ctx.resolvedRequestPath}\``;
		if (ctx.hasParams) {
			lines.push(`      const qs = ${QS_FROM_PARAMS};`);
			url = `\`${ctx.resolvedRequestPath}\${qs ? '?' + qs : ''}\``;
		}
		const parts = ctx.hasHeaders ? [`headers: ${HEADERS_GUARDED}`] : [];
		lines.push(...emitRawTail(ctx, "      ", url, parts));
	}
	if (!ctx.isRawOutput && !unsatisfiable) {
		const url = `\`${ctx.resolvedRequestPath}\``;
		if (ctx.hasHeaders) {
			const opts: string[] = [];
			if (d.hasBody) {
				const fields = bodyFieldArgs(ctx).map(
					([arg, field]) =>
						`'${field}': ${bodyArgValue(arg, argvKey(arg.name))}`
				);
				if (fields.length > 0) {
					opts.push(`body: { ${fields.join(", ")} }`);
				}
			}
			if (ctx.hasParams) {
				opts.push("query: queryParams");
			}
			opts.push(`headers: ${HEADERS_GUARDED}`);
			lines.push(
				...resultLines(
					ctx,
					"      ",
					apiCall(ctx, url, `{ ${opts.join(", ")} }`)
				)
			);
		} else if (typed) {
			lines.push(
				...resultLines(ctx, "      ", typedCall(ctx, sdk.typedArgs(ctx)))
			);
		} else {
			const opts = ctx.hasParams ? "{ query: queryParams }" : "";
			lines.push(...resultLines(ctx, "      ", apiCall(ctx, url, opts)));
		}
		lines.push(formatOutputCall(ctx, "      "));
	}
	return lines;
}

/** `computeVariantPromptBlock`. */
export function variantPromptBlock(
	op: OperationInfo,
	bodyFields: readonly Arg[]
): [string[], boolean] {
	const disc = op.bodyDiscriminator;
	if (!disc) {
		return [[], false];
	}
	const apiToFlag: [string, string][] = [];
	const available: string[] = [];
	const descriptions: [string, string][] = [];
	for (const a of bodyFields) {
		const path = bodyPath(a);
		if (path === undefined || path.length === 0) {
			continue;
		}
		const head = path[0] as string;
		pushUnique(available, head);
		if (path.length !== 1) {
			continue;
		}
		setEntry(apiToFlag, head, a.name);
		if (a.description !== "") {
			setEntry(descriptions, a.name, a.description);
		}
	}
	const flagOf = (f: string) => apiToFlag.find(([k]) => k === f)?.[1];
	const byKebab = (f: string) => {
		for (let i = bodyFields.length - 1; i >= 0; i--) {
			const a = bodyFields[i] as Arg;
			if (a.name === f) {
				return a;
			}
		}
		return undefined;
	};
	const discFlag = flagOf(disc.field);
	if (discFlag === undefined) {
		return [[], false];
	}
	const discRead = argvKey(discFlag);
	const block: string[] = [];
	let needsText = false;
	for (const [value, fields] of disc.variants) {
		const valueEsc = escapeSingle(value);
		const unavailable = fields.filter((f) => !available.includes(f));
		if (unavailable.length > 0) {
			const list = unavailable.join(", ");
			block.push(`      if (${discRead} === '${valueEsc}') {`);
			block.push(
				`        throw new Error('The ${valueEsc} variant requires ${escapeSingle(list)}, which cannot be supplied as flags. Pass --body with a complete request body.');`
			);
			block.push("      }");
			continue;
		}
		const flags = fields
			.map(flagOf)
			.filter((f): f is string => f !== undefined && f !== "");
		for (const flag of flags) {
			const read = argvKey(flag);
			const arg = byKebab(flag);
			const desc =
				descriptions.find(([k]) => k === flag)?.[1] ?? `value for --${flag}`;
			block.push(
				`      if (${discRead} === '${valueEsc}' && ${read} === undefined) {`
			);
			if (arg?.type !== "string" && arg?.type !== "enum") {
				block.push(
					`        throw new Error('--${flag} is required (or pass --body with this field set).');`
				);
				block.push("      }");
				continue;
			}
			needsText = true;
			const opts = arg.secret
				? `{ kind: 'secret', question: 'Enter value for --${flag}' }`
				: `{ question: 'Enter value for --${flag}' }`;
			block.push(
				`        ${read} = await promptForRequiredField('${flag}', '${escapeSingle(desc)}', ${opts});`
			);
			block.push("      }");
		}
	}
	return [block, needsText];
}

/** The imports of a command, in the order cf rendered them. */
export class Imports {
	private readonly typed: [string, Set<string>][] = [];
	private readonly named: [string, Set<string>][] = [];
	private readonly defaults: [string, string][] = [];

	private static add(
		list: [string, Set<string>][],
		path: string,
		names: readonly string[]
	): void {
		let entry = list.find(([p]) => p === path);
		if (!entry) {
			entry = [path, new Set()];
			list.push(entry);
		}
		for (const name of names) {
			entry[1].add(name);
		}
	}

	from(path: string, names: readonly string[]): void {
		Imports.add(this.named, path, names);
	}

	typeFrom(path: string, names: readonly string[]): void {
		Imports.add(this.typed, path, names);
	}

	/** Imports the default export of `path` as `name`. */
	defaultFrom(path: string, name: string): void {
		this.defaults.push([name, path]);
	}

	render(): string[] {
		const lines: string[] = [];
		const sorted = (names: Set<string>) => [...names].sort(codeUnitCompare);
		for (const [path, names] of this.typed) {
			if (names.size > 0) {
				lines.push(
					`import type { ${sorted(names).join(", ")} } from '${path}';`
				);
			}
		}
		for (const [path, names] of this.named) {
			if (names.size > 0) {
				lines.push(`import { ${sorted(names).join(", ")} } from '${path}';`);
			}
		}
		for (const [name, path] of this.defaults) {
			lines.push(`import ${name} from '${path}';`);
		}
		return lines;
	}
}

/** `buildImportSet`. */
export function imports(ctx: Ctx): Imports {
	const d = ctx.derived;
	const i = new Imports();
	const lib = "#lib";
	i.typeFrom("yargs", ["Argv", "CommandModule"]);
	i.typeFrom(`${lib}/cli-types.js`, ["CommonYargsOptions", "InferArgs"]);
	const authNames = ["createCommandClient"];
	if (ctx.needsAccountId) {
		authNames.push("getAccountId");
	}
	if (ctx.needsZoneId) {
		authNames.push("getZoneId");
	}
	if (ctx.needsWorkerName) {
		authNames.push("getWorkerName");
	}
	if (bodyBypassUsesRequestApi(ctx) || sdkCallUsesRequestApi(ctx)) {
		authNames.push("requestApi", "previewApiRequest");
	}
	i.from(`${lib}/auth.js`, authNames);
	if (usesUploadQuery(ctx)) {
		i.from("#api", ["queryString"]);
	}
	if (ctx.needsAccountId) {
		i.from(`${lib}/local.js`, ["LOCAL_ACCOUNT_ID"]);
	}
	i.from(`${lib}/output.js`, ["formatOutput"]);
	if (positionals(d).some((arg) => arg.isWorkerName)) {
		i.from(`${lib}/ui/theme.js`, ["theme"]);
	}
	if ((ctx.op.bodyUnions?.length ?? 0) > 0 && d.hasBodyParams) {
		i.from(`${lib}/body-unions.js`, ["validateBodyUnions"]);
	}
	i.from(`${lib}/progress.js`, ["withProgress"]);
	i.from(`${lib}/telemetry/index.js`, ["runWithTelemetry"]);
	i.typeFrom(`${lib}/telemetry/index.js`, ["ArgClassification"]);
	if (ctx.outputKind === "binary" || ctx.outputKind === "text") {
		i.from(`${lib}/raw-fetch.js`, [
			"fetchRawBytes",
			"previewRawRequest",
			"writeRawOutput",
		]);
	}
	const bodyFlags = bodyOptions(d);
	const bodyArgs = [...bodyFlags, ...bodyFieldArgs(ctx).map(([arg]) => arg)];
	if (d.hasFileUpload) {
		const uploadType = fileUploadType(ctx);
		if (
			multipartGuard(ctx) !== undefined ||
			uploadType === "multipart/form-data"
		) {
			i.from(`${lib}/input-validation.js`, ["readFileForFlagAsPart"]);
		}
		if (uploadType !== undefined && uploadType !== "multipart/form-data") {
			i.from(`${lib}/input-validation.js`, ["readFileForFlag"]);
		}
	}
	if (d.multipartFileFields.length > 0) {
		i.from(`${lib}/input-validation.js`, ["readMultipartFile"]);
	}
	if (hasNumberInputs(d)) {
		i.from(`${lib}/input-validation.js`, ["finiteNumber"]);
	}
	if (d.hasBody || d.hasBodyParams) {
		const names: string[] = [];
		if (d.hasBody && acceptsJson(ctx)) {
			names.push("parseBody");
			if (
				ctx.op.requiredBooleanBodyLiterals &&
				Object.keys(ctx.op.requiredBooleanBodyLiterals).length > 0
			) {
				names.push("requireBooleanBodyLiterals");
			}
			if (bodyFieldArgs(ctx).length > 0) {
				names.push("mergeBodyPositionals");
			}
		}
		if (d.hasBodyParams) {
			names.push("compactBody");
		}
		if (bodyArgs.some((a) => a.type === "objectMap")) {
			names.push("parseJsonMap");
		}
		if (bodyArgs.some((a) => a.type === "objectArray")) {
			names.push("parseObjectArray");
		}
		if (bodyArgs.some((a) => a.type === "nestedArray")) {
			names.push("parseNestedArray");
		}
		if (bodyArgs.some((a) => a.type === "scalarUnion")) {
			names.push("parseScalarValue");
		}
		if (d.hasBodyParams && !sdk.canEmitTypedBodyCall(ctx)) {
			names.push("setNestedValue");
		}
		i.from(`${lib}/body-parser.js`, names);
	}
	let text = ctx.variantPromptNeedsText;
	let enumerated = false;
	for (const a of bodyFlags) {
		if (!a.required) {
			continue;
		}
		if (a.choices !== undefined && a.choices.length > 0) {
			enumerated = true;
		} else if (a.type === "string") {
			text = true;
		}
	}
	if (text || enumerated || ctx.isDelete) {
		const names: string[] = [];
		if (text) {
			names.push("promptForRequiredField");
		}
		if (enumerated) {
			names.push("promptForRequiredEnumField");
		}
		if (ctx.isDelete) {
			names.push("confirmDelete");
		}
		i.from(`${lib}/prompt.js`, names);
	}
	if (sdk.makesTypedCall(ctx)) {
		i.defaultFrom(sdk.operationModule(ctx), "operation");
	}
	return i;
}
