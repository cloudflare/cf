import * as fsp from "node:fs/promises";
import * as path from "node:path";
import { generateWorkerTypes } from "./generate.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { Stats } from "node:fs";
import type { Argv, CommandModule } from "yargs";
import { commandOptions } from "#lib/file-options.js";
import { formatOutput } from "#lib/output.js";
import {
	CLOUDFLARE_CONFIG_FILENAME,
	findCloudflareConfig,
} from "#lib/project-settings.js";

function singleStringOption(flagName: string) {
	return (value: unknown) => {
		if (Array.isArray(value)) {
			throw new Error(`${flagName} can only be specified once.`);
		}
		if (typeof value !== "string" || value === "") {
			throw new Error(`${flagName} requires a non-empty value.`);
		}
		return value;
	};
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
	return error instanceof Error && "code" in error;
}

async function resolveExplicitConfigPath(
	rawConfigPath: string
): Promise<string> {
	const configPath = path.resolve(rawConfigPath);
	let stats: Stats;
	try {
		stats = await fsp.stat(configPath);
	} catch (error) {
		if (isNodeError(error) && error.code === "ENOENT") {
			throw new Error(`Config file not found: ${rawConfigPath}`, {
				cause: error,
			});
		}
		throw error;
	}
	if (!stats.isFile()) {
		throw new Error(`Config path is not a file: ${rawConfigPath}`);
	}
	return configPath;
}

function hasTrailingSeparator(value: string): boolean {
	return (
		value.endsWith("/") ||
		(process.platform === "win32" && value.endsWith("\\"))
	);
}

async function resolveExplicitOutputPath(
	rawOutputPath: string
): Promise<string> {
	if (hasTrailingSeparator(rawOutputPath)) {
		throw new Error(`Output path is a directory: ${rawOutputPath}`);
	}
	const outputPath = path.resolve(rawOutputPath);
	try {
		if ((await fsp.stat(outputPath)).isDirectory()) {
			throw new Error(`Output path is a directory: ${rawOutputPath}`);
		}
	} catch (error) {
		if (!isNodeError(error) || error.code !== "ENOENT") {
			throw error;
		}
	}
	return outputPath;
}

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(yargs, {
		config: {
			alias: "c",
			type: "string",
			description: "Path to the Cloudflare configuration file",
			requiresArg: true,
			coerce: singleStringOption("--config"),
			allowFile: false,
		},
		output: {
			alias: "o",
			type: "string",
			description:
				"Output file path for generated types (default: .cloudflare/types/index.d.ts next to the config file)",
			requiresArg: true,
			coerce: singleStringOption("--output"),
			allowFile: false,
		},
		"include-runtime": {
			type: "boolean",
			description: "Include Cloudflare Workers runtime types",
			default: true,
		},
	});
}

type TypesArgs = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, TypesArgs> = {
	command: "types",
	describe: "Generate types from cloudflare.config.ts",
	builder,
	handler: async (argv) => {
		if (argv.local) {
			throw new Error("--local is not supported by cf workers types.");
		}

		const configPath =
			argv.config !== undefined
				? await resolveExplicitConfigPath(argv.config)
				: findCloudflareConfig();
		if (configPath === null) {
			throw new Error(
				`${CLOUDFLARE_CONFIG_FILENAME} is required by cf workers types.`
			);
		}

		const explicitOutputPath =
			argv.output !== undefined
				? await resolveExplicitOutputPath(argv.output)
				: undefined;

		const outputPath = await generateWorkerTypes({
			configPath,
			outputPath: explicitOutputPath,
			mode: argv.mode,
			includeRuntime: argv.includeRuntime,
		});

		formatOutput(
			{ path: path.relative(process.cwd(), outputPath) },
			{ quiet: argv.quiet }
		);
	},
};

export default command;
