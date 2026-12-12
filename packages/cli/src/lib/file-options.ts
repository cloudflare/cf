import { readFile, stat } from "node:fs/promises";
import { markFileOptionsLoaded } from "./telemetry/lifecycle.js";
import { sanitizeTerminalText } from "./ui/sanitize.js";
import type { Argv } from "yargs";

const SUFFIX = ":file";

// These options already take a path as their value. Applying `:file` would
// replace that path with the file's contents before the command could use it.
const pathOptions = new WeakMap<object, Set<string>>();

export function markFilePathOptions(yargs: object, ...names: string[]): void {
	const paths = pathOptions.get(yargs) ?? new Set<string>();
	for (const name of names) {
		paths.add(name);
	}
	pathOptions.set(yargs, paths);
}

export function fileOptionToken(token: string): string | undefined {
	return /^--([\w-]+):file(?:=|$)/.exec(token)?.[1];
}

interface FileOptionParser {
	getOptions(): {
		key: Record<string, true>;
		array: string[];
		boolean: string[];
		number: string[];
	};
	getStrictOptions(): boolean;
	getGroups(): Record<string, string[]>;
	parsed: Argv["parsed"] & { defaulted?: Record<string, true> };
}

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
	args: readonly string[],
	excluded: readonly string[],
	positionalGroup: string,
	optionGroup: string
): void {
	const requested = new Set(
		args.map(fileOptionToken).filter((name) => name !== undefined)
	);
	if (requested.size === 0) {
		return;
	}
	for (const name of requested) {
		yargs.option(`${name}${SUFFIX}`, {
			type: "string",
			array: true,
			nargs: 1,
			hidden: true,
		});
	}
	const parser = yargs as unknown as FileOptionParser;
	yargs.middleware(async (argv) => {
		if (argv.help || !parser.parsed || parser.parsed.error) {
			return;
		}
		const { aliases, defaulted } = parser.parsed;
		const { key, array, boolean, number } = parser.getOptions();
		const groups = parser.getGroups();
		const handled = new Set<string>();
		for (const name of requested) {
			const option = `${name}${SUFFIX}`;
			if (!Object.hasOwn(argv, option) || handled.has(option)) {
				continue;
			}
			const dashName = name.replace(
				/[A-Z]/g,
				(char) => `-${char.toLowerCase()}`
			);
			const names = [
				...new Set([
					name,
					dashName,
					...(aliases[name] ?? []),
					...(aliases[dashName] ?? []),
				]),
			];
			const registered = names.some((alias) => Object.hasOwn(key, alias));
			if (!registered && !parser.getStrictOptions()) {
				continue;
			}
			if (!registered) {
				throw new Error(`Unknown argument: ${option}`);
			}
			if (
				names.some(
					(alias) =>
						excluded.includes(alias) || pathOptions.get(yargs)?.has(alias)
				) ||
				(names.some((alias) => groups[positionalGroup]?.includes(alias)) &&
					!names.some((alias) => groups[optionGroup]?.includes(alias)))
			) {
				throw new Error(
					`--${option} is not supported; see command help for --${name}.`
				);
			}
			if (
				!names.some((alias) => defaulted && Object.hasOwn(defaulted, alias)) &&
				names.some((alias) => Object.hasOwn(argv, alias))
			) {
				throw new Error(`Use either --${name} or --${option}, not both.`);
			}
			const paths: unknown = argv[option];
			const isArray = names.some((alias) => array.includes(alias));
			if (!Array.isArray(paths) || (!isArray && paths.length !== 1)) {
				throw new Error(
					`--${option} expects ${isArray ? "a file path" : "one file path"}.`
				);
			}
			const values = await Promise.all(
				paths.map((path: unknown) => readValue(option, path))
			);
			let value: unknown = isArray ? values : values[0];
			if (names.some((alias) => boolean.includes(alias))) {
				const text = values[0]?.trim();
				if (text !== "true" && text !== "false") {
					throw new Error(
						`--${option} expects file contents of true or false.`
					);
				}
				value = text === "true";
			} else if (names.some((alias) => number.includes(alias))) {
				const numbers = values.map((text) =>
					text.trim() === "" ? Number.NaN : Number(text)
				);
				if (!numbers.every(Number.isFinite)) {
					throw new Error(`--${option} expects a finite number.`);
				}
				value = isArray ? numbers : numbers[0];
			}
			for (const alias of names) {
				argv[alias] = value;
			}
			markFileOptionsLoaded(names);
			for (const alias of [option, ...(aliases[option] ?? [])]) {
				handled.add(alias);
				delete argv[alias];
			}
		}
	}, true);
}

export async function resolveSchemaFileOptions(
	argv: Record<string, unknown>,
	fields: readonly { name: string; type: string }[],
	camelCase: (name: string) => string
): Promise<void> {
	for (const { name, type } of fields) {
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
		argv[name] = type === "boolean" ? text.trim() : text;
		markFileOptionsLoaded([name, alias]);
		delete argv[option];
		delete argv[aliasOption];
	}
}
