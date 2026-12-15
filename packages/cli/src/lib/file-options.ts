import { readFile, stat } from "node:fs/promises";
import { markFileOptionsLoaded } from "./telemetry/lifecycle.js";
import { sanitizeTerminalText } from "./ui/sanitize.js";
import type { FlagDescriptor } from "./schema-flags.js";
import type { Argv, Options } from "yargs";

const SUFFIX = ":file";

type CommandOption = Options & {
	/** Opt out when the option already takes a path or runs before parsing. */
	allowFile?: false;
};
type ParsedOptions = Exclude<Argv["parsed"], false> & {
	aliases: Record<string, string[] | undefined>;
	defaulted?: Record<string, true>;
};

export function fileOptionToken(token: string): string | undefined {
	return /^--([\w:-]+):file(?:=|$)/.exec(token)?.[1];
}

const requestedFileOptions = new WeakMap<object, Set<string>>();

const companion = {
	type: "string",
	array: true,
	nargs: 1,
	hidden: true,
} as const;

async function readValue(option: string, value: unknown): Promise<string> {
	if (typeof value !== "string" || !value) {
		throw new Error(`--${option} requires a file path.`);
	}
	try {
		if ((await stat(value)).isFile()) {
			return await readFile(value, "utf8");
		}
	} catch (error) {
		const reason =
			error instanceof Error &&
			"code" in error &&
			typeof error.code === "string"
				? ` (${sanitizeTerminalText(error.code)})`
				: "";
		throw new Error(
			`--${option}: cannot read file '${sanitizeTerminalText(value)}'${reason}.`,
			{ cause: error }
		);
	}
	throw new Error(
		`--${option}: '${sanitizeTerminalText(value)}' is not a regular file.`
	);
}

export function configureFileOptions(
	yargs: Argv,
	args: readonly string[]
): void {
	const delimiter = args.indexOf("--");
	const options = delimiter === -1 ? args : args.slice(0, delimiter);
	const requested = new Set(
		options.map(fileOptionToken).filter((name) => name !== undefined)
	);
	if (requested.size > 0) {
		requestedFileOptions.set(yargs, requested);
	}
}

async function loadFileOption(
	argv: Record<string, unknown>,
	{ aliases, defaulted }: ParsedOptions,
	name: string,
	{ type, array }: CommandOption
): Promise<void> {
	const flag = `${name}${SUFFIX}`;
	const paths = argv[flag];
	if (paths === undefined) {
		return;
	}
	const names = [name, ...(aliases[name] ?? [])];
	if (
		!names.some((alias) => defaulted && Object.hasOwn(defaulted, alias)) &&
		names.some((alias) => Object.hasOwn(argv, alias))
	) {
		throw new Error(`Use either --${name} or --${flag}, not both.`);
	}
	const isArray = array || type === "array";
	if (!Array.isArray(paths) || (!isArray && paths.length !== 1)) {
		throw new Error(
			`--${flag} expects ${isArray ? "a file path" : "one file path"}.`
		);
	}
	const values = await Promise.all(
		paths.map(async (path: unknown) => {
			const text = await readValue(flag, path);
			if (type === "boolean") {
				const value = text.trim();
				if (value !== "true" && value !== "false") {
					throw new Error(`--${flag} expects file contents of true or false.`);
				}
				return value === "true";
			}
			if (type === "number") {
				const value = text.trim() === "" ? Number.NaN : Number(text);
				if (!Number.isFinite(value)) {
					throw new Error(`--${flag} expects a finite number.`);
				}
				return value;
			}
			return text;
		})
	);
	for (const alias of names) {
		argv[alias] = isArray ? values : values[0];
	}
	markFileOptionsLoaded(names);
	for (const alias of [flag, ...(aliases[flag] ?? [])]) {
		delete argv[alias];
	}
}

export function commandOptions<T, O extends Record<string, CommandOption>>(
	yargs: Argv<T>,
	options: O
) {
	if (requestedFileOptions.has(yargs)) {
		const fileLoadable = Object.entries(options).filter(
			([, option]) => option.allowFile !== false
		);
		for (const [name, { alias, global }] of fileLoadable) {
			const aliases = typeof alias === "string" ? [alias] : (alias ?? []);
			yargs.option(`${name}${SUFFIX}`, {
				...companion,
				alias: aliases.map((value) => `${value}${SUFFIX}`),
				global,
			});
		}
		// Install before registering coercions so they also run on file values.
		yargs.middleware(async (argv) => {
			// Parsed aliases and defaults distinguish an inline value from a default.
			const parsed = yargs.parsed as ParsedOptions | false;
			if (argv.help || !parsed || parsed.error) {
				return;
			}
			for (const [name, definition] of fileLoadable) {
				await loadFileOption(argv, parsed, name, definition);
			}
		}, true);
	}
	return yargs.option(options);
}

export function registerSchemaFileOptions<T>(yargs: Argv<T>): void {
	for (const name of requestedFileOptions.get(yargs) ?? []) {
		yargs.option(`${name}${SUFFIX}`, companion);
	}
}

export async function resolveSchemaFileOptions(
	argv: Record<string, unknown>,
	fields: readonly Pick<FlagDescriptor, "name" | "type" | "schema">[],
	camelCase: (name: string) => string
): Promise<void> {
	for (const { name, type, schema } of fields) {
		const option = `${name}${SUFFIX}`;
		const alias = camelCase(name);
		const aliasOption = `${alias}${SUFFIX}`;
		const paths = argv[option] ?? argv[aliasOption];
		if (paths === undefined) {
			continue;
		}
		if (!Array.isArray(paths) || paths.length !== 1) {
			throw new Error(`--${option} expects one file path.`);
		}
		if (Object.hasOwn(argv, name) || Object.hasOwn(argv, alias)) {
			throw new Error(`Use either --${name} or --${option}, not both.`);
		}
		const text = await readValue(option, paths[0]);
		if (type === "number" && text.trim() === "") {
			throw new Error(`--${option} expects a finite number.`);
		}
		const schemaType = schema.type;
		const nullOnly =
			schemaType === "null" ||
			(Array.isArray(schemaType) &&
				schemaType.length === 1 &&
				schemaType[0] === "null");
		argv[name] = type === "boolean" || nullOnly ? text.trim() : text;
		markFileOptionsLoaded([name, alias]);
		delete argv[option];
		delete argv[aliasOption];
	}
}
