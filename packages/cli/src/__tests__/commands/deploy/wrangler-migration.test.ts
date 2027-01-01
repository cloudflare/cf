import { spawnSync } from "node:child_process";
import {
	existsSync,
	mkdirSync,
	readFileSync,
	readdirSync,
	symlinkSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { readBuildOutput } from "@cloudflare/build-output-utils";
import { runInTempDir, seed } from "@cloudflare/workers-utils/test-helpers";
import { Miniflare } from "miniflare";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { parseWorkerConfig } from "../../../lib/build-output.js";
import { mockOutputStreams } from "../../helpers/capture-output.js";
import { setupMsw } from "../../helpers/msw.js";
import { runCf } from "../../helpers/run-cf.js";
import { recordRequests } from "./helpers.js";
import type * as Clack from "@clack/prompts";

const ciInfo = vi.hoisted(() => ({ isCI: false }));
const confirm = vi.hoisted(() => vi.fn().mockResolvedValue(false));
vi.mock("@clack/prompts", async (importOriginal) => ({
	...(await importOriginal<typeof Clack>()),
	confirm,
}));
vi.mock("ci-info", () => ({ default: ciInfo }));
vi.mock("../../../lib/update-check.js", () => ({
	getUpdateNotice: () => undefined,
	maybeStartBackgroundUpdateCheck: () => {},
}));

const legacyProject = {
	"package.json": JSON.stringify({
		name: "legacy-worker",
		type: "module",
		// TypeScript is declared so project setup has nothing to install, which would download
		// every dependency
		devDependencies: {
			cf: "1.0.0-rc.6",
			typescript: "5.9.3",
			wrangler: "4.168.0",
		},
	}),
	"wrangler.jsonc": JSON.stringify({
		name: "legacy-worker",
		main: "src/worker.js",
		compatibility_date: "2026-08-15",
		assets: { directory: "./public" },
		vars: { API_MESSAGE: "Hello from a binding" },
	}),
	"public/index.html": "<!doctype html><title>Home</title>",
	"src/worker.js": `export default {
		fetch(request, env) {
			if (new URL(request.url).pathname === "/api") {
				return new Response(env.API_MESSAGE);
			}
			return new Response(null, { status: 404 });
		}
	};`,
};

function projectFiles(directory = "."): string[] {
	return readdirSync(directory, { withFileTypes: true })
		.flatMap((entry) => {
			const path = join(directory, entry.name);
			if (path === "home") {
				return [];
			}
			return entry.isDirectory() ? [path, ...projectFiles(path)] : [path];
		})
		.sort();
}

function linkWrangler() {
	mkdirSync("node_modules", { recursive: true });
	symlinkSync(
		fileURLToPath(
			new URL(
				"../../../../../../fixtures/wrangler-bundler-project/node_modules/wrangler/",
				import.meta.url
			)
		),
		resolve("node_modules/wrangler"),
		"junction"
	);
}

function preview(...command: string[]) {
	const result = spawnSync(
		process.execPath,
		[
			"--import",
			import.meta.resolve("tsx"),
			fileURLToPath(new URL("../../../dev.ts", import.meta.url)),
			...command,
			"--dry-run",
		],
		{
			encoding: "utf8",
			env: {
				...process.env,
				CI: "true",
				WRANGLER_LOG_PATH: resolve("unexpected-log"),
				WRANGLER_OUTPUT_FILE_PATH: resolve("unexpected-output"),
			},
		}
	);
	if (result.error) {
		throw result.error;
	}
	return { status: result.status, output: result.stderr + result.stdout };
}

describe("deploying a legacy Wrangler project", () => {
	runInTempDir();
	setupMsw();
	const std = mockOutputStreams();
	beforeEach(() => {
		vi.stubEnv("CF_SEND_TELEMETRY", "false");
		vi.stubEnv("CLOUDFLARE_ENV", undefined);
	});

	it("previews the existing Worker and its triggers without changing the checkout", async () => {
		const project = {
			...legacyProject,
			".gitignore": "node_modules/\n",
			".env": "CLOUDFLARE_ENV=\n",
			"package.json":
				JSON.stringify(JSON.parse(legacyProject["package.json"]), null, "\t") +
				"\n",
			"src/counter/index.ts": 'export { Counter } from "counter-package";',
			"node_modules/counter-impl/package.json": JSON.stringify({
				exports: "./counter.js",
			}),
			"node_modules/counter-impl/counter.js": "export class Counter {}",
			"wrangler.jsonc":
				"// Keep this config as written\n" +
				JSON.stringify(
					{
						...JSON.parse(legacyProject["wrangler.jsonc"]),
						assets: { directory: "./public", run_worker_first: ["/api/*"] },
						durable_objects: {
							bindings: [{ name: "COUNTERS", class_name: "Counter" }],
						},
						migrations: [{ tag: "v1", new_sqlite_classes: ["Counter"] }],
						triggers: { crons: ["0 8 * * 4", "0 10 * * 5"] },
						alias: {
							"counter-module": "./src/counter/index.ts",
							"counter-package": "counter-impl",
							"unused-module": "./src/not-in-this-build",
						},
						routes: [{ pattern: "counter.example.com", custom_domain: true }],
					},
					null,
					"\t"
				),
			"src/worker.js": `export { Counter } from "counter-module";\n${legacyProject["src/worker.js"]}`,
		};
		await seed(project);
		linkWrangler();
		const before = projectFiles();
		for (const [command, expected] of [
			[
				["deploy"],
				[
					"Total Upload:",
					"env.COUNTERS (Counter)",
					"new_sqlite_classes",
					"v1",
					"/api/*",
				],
			],
			[
				["workers", "triggers", "deploy"],
				["counter.example.com (custom domain)", "0 8 * * 4", "0 10 * * 5"],
			],
		] as const) {
			const { status, output } = preview(...command);
			expect(status).toBe(0);
			expect(output).toContain("Preview current Wrangler project");
			for (const text of expected) {
				expect(output).toContain(text);
			}
			expect(projectFiles()).toEqual(before);
			for (const [file, contents] of Object.entries(project)) {
				expect(readFileSync(file, "utf8")).toBe(contents);
			}
		}
	}, 60_000);

	it("forwards the selected environment's dotenv files in Wrangler order", async () => {
		vi.stubEnv("WRANGLER_CI_OVERRIDE_NAME", undefined);
		await seed({
			...legacyProject,
			"wrangler.jsonc": JSON.stringify({
				...JSON.parse(legacyProject["wrangler.jsonc"]),
				env: { staging: {} },
			}),
			".env": "CLOUDFLARE_ENV=staging\n",
			".env.local": "WRANGLER_CI_OVERRIDE_NAME=wrong-base-name\n",
			".env.staging": "WRANGLER_CI_OVERRIDE_NAME=staging-worker\n",
		});
		linkWrangler();
		const staging = preview("deploy");
		expect(staging.status).toBe(0);
		expect(staging.output).toContain('expected "staging-worker"');
		await seed({
			".env.staging.local": "WRANGLER_CI_OVERRIDE_NAME=local-worker\n",
		});
		const local = preview("deploy");
		expect(local.status).toBe(0);
		expect(local.output).toContain('expected "local-worker"');
	}, 60_000);

	it("uses the native config in a parent directory before a nested Wrangler config", async () => {
		await seed({
			"cloudflare.config.ts": `export default { worker: { name: "native-worker", compatibilityDate: "2026-01-01", entrypoint: "src/index.ts" } };`,
			"nested/wrangler.jsonc": legacyProject["wrangler.jsonc"],
			"nested/public/index.html": "<title>Nested</title>",
		});
		process.chdir("nested");
		await expect(runCf(["deploy", "public", "--dry-run"])).rejects.toThrow(
			"cloudflare.config.ts configures a Worker entrypoint"
		);
	});

	it.each([
		["--worker", ["--worker", "other"]],
		["--mode", ["--mode", "staging"]],
		["--tag", ["--tag", "v1"]],
		["--message", ["--message", "release"]],
		["--secrets-file", ["--secrets-file", "secrets.json"]],
		["--dispatch-namespace", ["--dispatch-namespace", "tenant"]],
		["--containers-rollout", ["--containers-rollout", "none"]],
		["--force", ["--force"]],
		["--no-provision", ["--no-provision"]],
		["a static assets directory", ["public"]],
	] as const)("rejects %s before starting Wrangler", async (option, args) => {
		await seed(legacyProject);
		const before = projectFiles();
		await expect(runCf(["deploy", "--dry-run", ...args])).rejects.toThrow(
			`Cannot preview wrangler.jsonc with ${option}. Omit it`
		);
		expect(projectFiles()).toEqual(before);
	});

	it.each([
		[
			"Containers",
			{
				containers: [
					{ class_name: "Container", image: "docker.io/example/worker:1" },
				],
			},
		],
		["Workers Sites", { site: { bucket: "./public" } }],
		[
			"a Python Worker",
			{ main: "worker.py", compatibility_flags: ["python_workers"] },
		],
		[
			"an unsafe.capnp schema",
			{ unsafe: { capnp: { compiled_schema: "schema.bin" } } },
		],
	] as const)(
		"refuses to build %s in a read-only preview",
		async (reason, config) => {
			await seed({
				"wrangler.jsonc": JSON.stringify({
					name: "legacy-worker",
					compatibility_date: "2026-08-15",
					...config,
				}),
			});
			linkWrangler();
			const before = projectFiles();
			await expect(runCf(["deploy", "--dry-run"])).rejects.toThrow(
				`This project uses ${reason}, which cf cannot build read-only.`
			);
			expect(projectFiles()).toEqual(before);
		}
	);

	it.each([".", "temp"])(
		"refuses a scratch directory inside the checkout (%s)",
		async (directory) => {
			await seed(legacyProject);
			linkWrangler();
			mkdirSync(directory, { recursive: true });
			for (const key of ["TMPDIR", "TEMP", "TMP"]) {
				vi.stubEnv(key, resolve(directory));
			}
			const before = projectFiles();
			await expect(runCf(["deploy", "--dry-run"])).rejects.toThrow(
				"Set your system temporary directory outside the checkout"
			);
			expect(projectFiles()).toEqual(before);
		}
	);

	it("returns the Wrangler build failure without trying static setup", async () => {
		await seed({
			...legacyProject,
			"wrangler.jsonc": JSON.stringify({
				...JSON.parse(legacyProject["wrangler.jsonc"]),
				alias: { "missing-module": "./src/missing-target" },
			}),
			"src/worker.js": 'import "missing-module";',
		});
		linkWrangler();
		const before = projectFiles();
		const { status, output } = preview("deploy");
		expect(status).toBe(1);
		expect(output).toContain("Preview current Wrangler project");
		expect(output).toContain("missing-module");
		expect(output).toContain("missing-target");
		expect(projectFiles()).toEqual(before);
	}, 60_000);

	it("names the alias and the missing project package", async () => {
		await seed({
			...legacyProject,
			"wrangler.jsonc": JSON.stringify({
				...JSON.parse(legacyProject["wrangler.jsonc"]),
				alias: { "counter-module": "missing-counter-package" },
			}),
			"src/worker.js": 'import "counter-module";',
		});
		linkWrangler();
		await expect(runCf(["deploy", "--dry-run"])).rejects.toThrow(
			'Cannot resolve alias "counter-module" to package "missing-counter-package" from wrangler.jsonc'
		);
	});

	it("does not install Wrangler or run a custom build to preview a Worker", async () => {
		await seed({
			...legacyProject,
			".env": "CLOUDFLARE_ENV=staging\n",
			"wrangler.jsonc": JSON.stringify({
				...JSON.parse(legacyProject["wrangler.jsonc"]),
				env: {
					staging: {
						build: {
							command: `node -e "require('node:fs').writeFileSync('side-effect', '')"`,
						},
					},
				},
			}),
		});
		const before = projectFiles();
		await expect(runCf(["deploy", "--dry-run"])).rejects.toThrow(
			"Install Wrangler"
		);
		expect(projectFiles()).toEqual(before);
		linkWrangler();
		await expect(runCf(["deploy", "--dry-run"])).rejects.toThrow(
			"custom build.command"
		);
		expect(existsSync("side-effect")).toBe(false);
	});

	it.each([
		{
			scenario: "declined in a TTY",
			stdinTTY: true,
			isCI: false,
			prompted: true,
		},
		{
			scenario: "unavailable in CI",
			stdinTTY: true,
			isCI: true,
			prompted: false,
		},
		{
			scenario: "unavailable with piped stdin",
			stdinTTY: false,
			isCI: false,
			prompted: false,
		},
	])(
		"stops before setup when migration is $scenario",
		async ({ stdinTTY, isCI, prompted }) => {
			await seed(legacyProject);
			const requests = recordRequests();
			const before = projectFiles();
			const originalStdinTTY = Object.getOwnPropertyDescriptor(
				process.stdin,
				"isTTY"
			);
			Object.defineProperty(process.stdin, "isTTY", {
				configurable: true,
				value: stdinTTY,
			});
			std.setStderrTTY(true);
			ciInfo.isCI = isCI;
			confirm.mockClear();
			try {
				await expect(runCf(["deploy"])).rejects.toThrow(
					"cf can't run this project until its Wrangler config is migrated. Run this command again and accept the migration, or run cf migrate first."
				);
				// The error box wraps the message, so check its first line
				expect(std.err).toContain(
					"cf can't run this project until its Wrangler config is migrated"
				);
				expect(confirm).toHaveBeenCalledTimes(prompted ? 1 : 0);
				expect(projectFiles()).toEqual(before);
				for (const [file, contents] of Object.entries(legacyProject)) {
					expect(readFileSync(file, "utf8")).toBe(contents);
				}
				expect(requests).toEqual([]);
			} finally {
				ciInfo.isCI = false;
				if (originalStdinTTY) {
					Object.defineProperty(process.stdin, "isTTY", originalStdinTTY);
				} else {
					Reflect.deleteProperty(process.stdin, "isTTY");
				}
			}
		}
	);

	it("builds a working Worker route and binding after explicit migration", async () => {
		await seed({
			...legacyProject,
			"node_modules/cf/package.json": JSON.stringify({
				name: "cf",
				type: "module",
				exports: { "./config": "./config.mjs" },
			}),
			"node_modules/cf/config.mjs": `export * from ${JSON.stringify(import.meta.resolve("@cloudflare/config/public"))};`,
		});
		linkWrangler();
		vi.stubEnv("CLOUDFLARE_ENV", undefined);
		vi.stubEnv("WRANGLER_LOG_PATH", resolve(".wrangler/logs"));

		const migration = await runCf(["migrate"]);
		expect(migration.exitCode).toBe(0);
		const build = await runCf(["build"]);
		expect(build.exitCode).toBe(0);
		expect(existsSync("cloudflare.config.ts")).toBe(true);

		const { rootConfig, workers } = await readBuildOutput(process.cwd());
		const worker = workers.default;
		const { name } = worker.config;
		const {
			main,
			vars,
			compatibility_date: compatibilityDate,
		} = parseWorkerConfig(worker, rootConfig).wranglerConfig;
		if (
			!name ||
			!main ||
			!compatibilityDate ||
			!worker.assetsDir ||
			typeof vars.API_MESSAGE !== "string"
		) {
			throw new Error(
				"Expected migrated Build Output to include the Worker, assets, and text binding"
			);
		}
		const runtime = new Miniflare({
			cf: false,
			workers: [
				{
					config: {
						name,
						compatibilityDate,
						manifest: {
							mainModule: "worker.mjs",
							modules: {
								"worker.mjs": {
									type: "esm",
									contents: readFileSync(main, "utf8"),
								},
							},
						},
						assets: { directory: worker.assetsDir, hasUserWorker: true },
						env: { API_MESSAGE: { type: "text", value: vars.API_MESSAGE } },
					},
				},
			],
		});
		try {
			const api = await runtime.dispatchFetch("http://localhost/api");
			expect(api.status).toBe(200);
			expect(await api.text()).toBe("Hello from a binding");
			const homepage = await runtime.dispatchFetch("http://localhost/");
			expect(homepage.status).toBe(200);
			expect(await homepage.text()).toBe(legacyProject["public/index.html"]);
		} finally {
			await runtime.dispose();
		}
	}, 120_000);
});
