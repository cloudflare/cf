import { mkdir, readFile, stat, symlink, utimes } from "node:fs/promises";
import path from "node:path";
import * as runtimeTypes from "@cloudflare/runtime-types";
import { runInTempDir, seed } from "@cloudflare/workers-utils/test-helpers";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { generateWorkerTypes } from "../../commands/workers/types/generate.js";
import { captureOutput } from "../helpers/capture-output.js";
import { runCf } from "../helpers/run-cf.js";

const RUNTIME_TYPES = "declare const runtimeBinding: Fetcher;\n";
const TYPES_PATH = path.join(".cloudflare", "types", "index.d.ts");

const telemetryEvents = vi.hoisted<
	Array<{ name: string; properties: Record<string, unknown> }>
>(() => []);

vi.mock("@cloudflare/runtime-types", () => ({
	appendRuntimeTypes: vi.fn(),
}));

vi.mock("../../lib/telemetry/dispatcher.js", () => ({
	getTelemetryDispatcher: () => ({
		enabled: true,
		sendCommandEvent: (name: string, properties: Record<string, unknown>) =>
			telemetryEvents.push({ name, properties }),
		sendAdhocEvent: vi.fn(),
	}),
}));

function workerConfig(
	compatibilityDate = "2026-09-01",
	compatibilityFlags = ["nodejs_compat"]
): string {
	return `export default {
	worker: {
		name: "example-worker",
		compatibilityDate: ${JSON.stringify(compatibilityDate)},
		compatibilityFlags: ${JSON.stringify(compatibilityFlags)},
	},
};`;
}

describe("cf workers types", () => {
	runInTempDir();
	let output: ReturnType<typeof captureOutput>;

	beforeEach(() => {
		output = captureOutput();
		telemetryEvents.length = 0;
		vi.clearAllMocks();
		vi.mocked(runtimeTypes.appendRuntimeTypes).mockImplementation(
			async (content) => `${content}\n${RUNTIME_TYPES}`
		);
	});

	it("generates inferred and runtime types by default", async () => {
		await seed({ "cloudflare.config.ts": workerConfig() });

		await runCf(["workers", "types"]);

		expect(runtimeTypes.appendRuntimeTypes).toHaveBeenCalledWith(
			expect.stringContaining('import("cf/config").UnwrapConfig'),
			{
				compatibilityDate: "2026-09-01",
				compatibilityFlags: ["nodejs_compat"],
				existingContent: undefined,
			}
		);
		const generated = await readFile(TYPES_PATH, "utf8");
		expect(generated).toContain('import("cf/config").UnwrapConfig');
		expect(generated).toContain('import("../../cloudflare.config").default');
		expect(generated).toContain(RUNTIME_TYPES);
		expect(JSON.parse(output.stdout())).toEqual({ path: TYPES_PATH });
	});

	it("omits runtime types when --include-runtime=false", async () => {
		await seed({ "cloudflare.config.ts": workerConfig() });

		await runCf(["workers", "types", "--include-runtime", "false"]);

		expect(runtimeTypes.appendRuntimeTypes).not.toHaveBeenCalled();
		const generated = await readFile(TYPES_PATH, "utf8");
		expect(generated).toContain('import("cf/config").UnwrapConfig');
		expect(generated).not.toContain(RUNTIME_TYPES);
	});

	it("loads --include-runtime from a file", async () => {
		await seed({
			"cloudflare.config.ts": workerConfig(),
			"include-runtime.txt": "false\n",
		});

		await runCf([
			"workers",
			"types",
			"--include-runtime:file",
			"include-runtime.txt",
		]);

		expect(runtimeTypes.appendRuntimeTypes).not.toHaveBeenCalled();
		expect(await readFile(TYPES_PATH, "utf8")).not.toContain(RUNTIME_TYPES);
	});

	it.each(["config", "output"])(
		"rejects :file for the --%s path option",
		async (option) => {
			await expect(
				runCf(["workers", "types", `--${option}:file`, "missing.txt"])
			).rejects.toThrow(`Unknown argument: ${option}:file`);
		}
	);

	it("passes the existing declaration to the runtime-types cache", async () => {
		await seed({
			"cloudflare.config.ts": workerConfig(),
			[TYPES_PATH]: "existing declaration",
		});

		await runCf(["workers", "types"]);

		expect(runtimeTypes.appendRuntimeTypes).toHaveBeenCalledWith(
			expect.any(String),
			expect.objectContaining({ existingContent: "existing declaration" })
		);
	});

	it("does not rewrite unchanged output", async () => {
		await seed({ "cloudflare.config.ts": workerConfig() });
		await runCf(["workers", "types"]);
		const unchangedTime = new Date("2020-01-01T00:00:00.000Z");
		await utimes(TYPES_PATH, unchangedTime, unchangedTime);

		await runCf(["workers", "types"]);

		expect((await stat(TYPES_PATH)).mtimeMs).toBe(unchangedTime.getTime());
	});

	it("uses --mode when evaluating function-form config", async () => {
		await seed({
			"cloudflare.config.ts": `export default ({ mode }) => ({
	worker: {
		name: "example-worker",
		compatibilityDate: mode === "staging" ? "2026-09-02" : "2026-09-01",
	},
});`,
		});

		await runCf(["workers", "types", "--mode", "staging"]);

		expect(runtimeTypes.appendRuntimeTypes).toHaveBeenCalledWith(
			expect.any(String),
			expect.objectContaining({ compatibilityDate: "2026-09-02" })
		);
	});

	it("requires cloudflare.config.ts", async () => {
		await expect(runCf(["workers", "types"])).rejects.toThrow(
			"cloudflare.config.ts is required by cf workers types."
		);
	});

	it("requires a Worker definition", async () => {
		await seed({ "cloudflare.config.ts": "export default {};" });

		await expect(runCf(["workers", "types"])).rejects.toThrow(
			"cloudflare.config.ts must define a Worker to generate types."
		);
	});

	it("rejects --local", async () => {
		await expect(runCf(["workers", "types", "--local"])).rejects.toThrow(
			"--local is not supported by cf workers types."
		);
	});

	it("loads an explicit config file with --config and writes types next to it by default", async () => {
		const customConfig = path.join("apps", "api", "cloudflare.prod.config.ts");
		await seed({ [customConfig]: workerConfig("2026-09-05") });

		await runCf(["workers", "types", "--config", customConfig]);

		const expectedOutput = path.join("apps", "api", TYPES_PATH);
		const generated = await readFile(expectedOutput, "utf8");
		expect(generated).toContain(
			'import("../../cloudflare.prod.config").default'
		);
		expect(runtimeTypes.appendRuntimeTypes).toHaveBeenCalledWith(
			expect.any(String),
			expect.objectContaining({ compatibilityDate: "2026-09-05" })
		);
		expect(JSON.parse(output.stdout())).toEqual({ path: expectedOutput });
	});

	it("preserves logical paths through symlinked directories for generated imports", async () => {
		const targetConfig = path.join("real-src", "cloudflare.config.ts");
		await seed({ [targetConfig]: workerConfig("2026-09-06") });
		await symlink(
			path.resolve("real-src"),
			"sandbox",
			process.platform === "win32" ? "junction" : "dir"
		);

		const linkedConfig = path.join("sandbox", "cloudflare.config.ts");
		const customOutput = path.join("bazel-out", "types", "env.d.ts");
		await runCf(["workers", "types", "-c", linkedConfig, "-o", customOutput]);

		const generated = await readFile(customOutput, "utf8");
		expect(generated).toContain(
			'import("../../sandbox/cloudflare.config").default'
		);
		expect(generated).not.toContain("real-src");
		expect(JSON.parse(output.stdout())).toEqual({ path: customOutput });
	});

	it.skipIf(process.platform === "win32")(
		"follows symlinked config files without resolving realpath for generated imports",
		async () => {
			const targetConfig = path.join("real-src", "cloudflare.config.ts");
			await seed({ [targetConfig]: workerConfig("2026-09-06") });
			await mkdir("sandbox", { recursive: true });
			const symlinkConfig = path.join("sandbox", "cloudflare.config.ts");
			await symlink(path.resolve(targetConfig), symlinkConfig);

			const customOutput = path.join("bazel-out", "types", "env.d.ts");
			await runCf([
				"workers",
				"types",
				"-c",
				symlinkConfig,
				"-o",
				customOutput,
			]);

			const generated = await readFile(customOutput, "utf8");
			expect(generated).toContain(
				'import("../../sandbox/cloudflare.config").default'
			);
			expect(generated).not.toContain("real-src");
			expect(JSON.parse(output.stdout())).toEqual({ path: customOutput });
		}
	);

	it("writes generated types to a custom nested --output path with relative config import", async () => {
		await seed({ "cloudflare.config.ts": workerConfig() });
		const customOutput = path.join("generated", "types", "worker-env.d.ts");

		await runCf(["workers", "types", "--output", customOutput]);

		const generated = await readFile(customOutput, "utf8");
		expect(generated).toContain('import("../../cloudflare.config").default');
		expect(generated).toContain(RUNTIME_TYPES);
		expect(JSON.parse(output.stdout())).toEqual({ path: customOutput });
	});

	it("does not rewrite unchanged --output file", async () => {
		await seed({ "cloudflare.config.ts": workerConfig() });
		const customOutput = path.join("out", "types.d.ts");
		await runCf(["workers", "types", "--output", customOutput]);
		const unchangedTime = new Date("2020-01-01T00:00:00.000Z");
		await utimes(customOutput, unchangedTime, unchangedTime);

		await runCf(["workers", "types", "--output", customOutput]);

		expect((await stat(customOutput)).mtimeMs).toBe(unchangedTime.getTime());
	});

	it("names the custom config file when it defines no Worker", async () => {
		const customConfig = "worker.config.ts";
		await seed({ [customConfig]: "export default {};" });

		await expect(
			runCf(["workers", "types", "--config", customConfig])
		).rejects.toThrow(
			"worker.config.ts must define a Worker to generate types."
		);
	});

	it("rejects a missing --config file", async () => {
		await expect(
			runCf(["workers", "types", "--config", "missing.config.ts"])
		).rejects.toThrow("Config file not found: missing.config.ts");
	});

	it("rejects a directory passed to --config", async () => {
		await mkdir("config-dir", { recursive: true });

		await expect(
			runCf(["workers", "types", "--config", "config-dir"])
		).rejects.toThrow("Config path is not a file: config-dir");
	});

	it("rejects a directory passed to --output", async () => {
		await seed({ "cloudflare.config.ts": workerConfig() });
		await mkdir("existing-dir", { recursive: true });

		await expect(
			runCf(["workers", "types", "--output", "existing-dir"])
		).rejects.toThrow("Output path is a directory: existing-dir");
	});

	it("rejects a trailing slash on --output", async () => {
		await seed({ "cloudflare.config.ts": workerConfig() });

		await expect(
			runCf(["workers", "types", "--output", "dist/types/"])
		).rejects.toThrow("Output path is a directory: dist/types/");
	});

	it("rejects a symlink to a directory passed to --output", async () => {
		await seed({ "cloudflare.config.ts": workerConfig() });
		await mkdir("real-dir", { recursive: true });
		await symlink(
			path.resolve("real-dir"),
			"linked-dir",
			process.platform === "win32" ? "junction" : "dir"
		);

		await expect(
			runCf(["workers", "types", "--output", "linked-dir"])
		).rejects.toThrow("Output path is a directory: linked-dir");
	});

	it("refuses to overwrite the config file with --output", async () => {
		const originalConfig = workerConfig();
		await seed({ "cloudflare.config.ts": originalConfig });

		await expect(
			runCf(["workers", "types", "--output", "cloudflare.config.ts"])
		).rejects.toThrow("Output path cannot overwrite the config file:");
		expect(await readFile("cloudflare.config.ts", "utf8")).toBe(originalConfig);
	});

	it.skipIf(process.platform === "win32")(
		"refuses to overwrite the config file through a symlinked --output",
		async () => {
			const originalConfig = workerConfig();
			await seed({ "cloudflare.config.ts": originalConfig });
			await symlink(path.resolve("cloudflare.config.ts"), "linked-config.ts");

			await expect(
				runCf(["workers", "types", "--output", "linked-config.ts"])
			).rejects.toThrow("Output path cannot overwrite the config file:");
			expect(await readFile("cloudflare.config.ts", "utf8")).toBe(
				originalConfig
			);
		}
	);

	it.skipIf(process.platform === "win32")(
		"rejects a dangling symlink passed to --config",
		async () => {
			await symlink(path.resolve("missing.config.ts"), "dangling.config.ts");

			await expect(
				runCf(["workers", "types", "--config", "dangling.config.ts"])
			).rejects.toThrow("Config file not found: dangling.config.ts");
		}
	);

	it("normalizes relative configPath to an absolute output path in generateWorkerTypes", async () => {
		const relativeConfig = path.join("apps", "api", "cloudflare.config.ts");
		await seed({ [relativeConfig]: workerConfig() });

		const outputPath = await generateWorkerTypes({
			configPath: relativeConfig,
			mode: undefined,
			includeRuntime: false,
		});

		expect(path.isAbsolute(outputPath)).toBe(true);
		expect(outputPath).toBe(path.resolve("apps", "api", TYPES_PATH));
	});

	it.each([
		{
			name: "empty --config",
			args: ["workers", "types", "--config", ""],
			error: "--config requires a non-empty value.",
		},
		{
			name: "equals-form empty --config=",
			args: ["workers", "types", "--config="],
			error: "--config requires a non-empty value.",
		},
		{
			name: "repeated --config",
			args: ["workers", "types", "--config", "a.ts", "-c", "b.ts"],
			error: "--config can only be specified once.",
		},
		{
			name: "empty --output",
			args: ["workers", "types", "--output", ""],
			error: "--output requires a non-empty value.",
		},
		{
			name: "repeated --output",
			args: ["workers", "types", "--output", "a.d.ts", "-o", "b.d.ts"],
			error: "--output can only be specified once.",
		},
	])("rejects $name", async ({ args, error }) => {
		await expect(runCf(args)).rejects.toThrow(error);
	});

	it("redacts --config/-c and --output/-o paths in telemetry", async () => {
		const customConfig = path.join("secret-dir", "cloudflare.config.ts");
		const customOutput = path.join("secret-out", "types.d.ts");
		await seed({ [customConfig]: workerConfig() });

		await runCf([
			"workers",
			"types",
			"-c",
			customConfig,
			"-o",
			customOutput,
			"--include-runtime",
			"false",
		]);

		const started = telemetryEvents.find(
			(event) => event.name === "cf command started"
		);
		expect(started?.properties).toMatchObject({
			command: "workers types",
			argsUsed: ["config", "include-runtime", "output"],
			sanitizedArgs: {
				config: "<REDACTED>",
				"include-runtime": false,
				output: "<REDACTED>",
			},
		});
		expect(JSON.stringify(telemetryEvents)).not.toContain("secret-dir");
		expect(JSON.stringify(telemetryEvents)).not.toContain("secret-out");
	});
});
