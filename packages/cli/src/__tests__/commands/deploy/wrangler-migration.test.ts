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
		devDependencies: { cf: "1.0.0-rc.6", wrangler: "4.168.0" },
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
			"src/counter.js": "export class Counter {}",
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
						alias: { "counter-module": "./src/counter.js" },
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

	it("returns the Wrangler build failure without trying static setup", async () => {
		await seed({
			...legacyProject,
			"src/worker.js": 'import "./missing-module.js";',
		});
		linkWrangler();
		const before = projectFiles();
		const { status, output } = preview("deploy");
		expect(status).toBe(1);
		expect(output).toContain("missing-module.js");
		expect(projectFiles()).toEqual(before);
	}, 60_000);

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
					"Wrangler migration did not run"
				);
				expect(std.err).toContain("cf migrate wrangler.jsonc");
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

		const migration = await runCf([
			"migrate",
			"wrangler.jsonc",
			"--no-install",
		]);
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
