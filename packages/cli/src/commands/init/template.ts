import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { PackageManager } from "./workers.js";

// Plugins import vite/vitest directly. Share Vite+'s core and bundled Vitest
// to avoid duplicate Vite instances and split test runner state.
// https://viteplus.dev/guide/local-cli#manual-installation
export const WORKER_TEMPLATE_DEV_DEPENDENCIES = {
	"@cloudflare/oxlint-config": "0.3.0",
	"@cloudflare/vite-plugin": "^2.0.0",
	"@cloudflare/vitest-plugin": "^1.8.3",
	typescript: "^7.0.2",
	vite: "npm:@voidzero-dev/vite-plus-core@8.4.2000",
	"vite-plus": "1.10.0",
	vitest: "5.1.2",
} as const;

export interface WorkerTemplateOptions {
	name: string;
	compatibilityDate: string;
	cfVersion: string;
	packageManager: PackageManager;
	downloaded?: boolean;
}

export function renderWorkerTemplate(
	options: WorkerTemplateOptions
): Record<string, string> {
	return {
		".gitignore": renderGitignore(),
		"cloudflare.config.ts": renderCloudflareConfig(options),
		"package.json": renderPackageJson(options),
		...(options.packageManager === "pnpm"
			? { "pnpm-workspace.yaml": renderPnpmWorkspace() }
			: {}),
		...(options.packageManager === "yarn"
			? { ".yarnrc.yml": "nodeLinker: node-modules\n" }
			: {}),
		"src/index.ts": renderEntrypoint(),
		...(options.downloaded ? {} : { "test/index.test.ts": renderTest() }),
		"tsconfig.json": renderTsconfig(),
		"vite.config.ts": renderViteConfig(),
		"vitest.config.ts": renderVitestConfig(),
	};
}

export async function writeWorkerFiles(
	target: string,
	files: Record<string, string>
): Promise<void> {
	for (const [path, contents] of Object.entries(files)) {
		const filePath = join(target, path);
		await mkdir(dirname(filePath), { recursive: true });
		await writeFile(filePath, contents, { flag: "wx" });
	}
}

function renderPnpmWorkspace(): string {
	return `packages:
  - "."

# Share Vite+'s core and Vitest with plugins to avoid duplicate runtimes.
overrides:
  vite: ${JSON.stringify(WORKER_TEMPLATE_DEV_DEPENDENCIES.vite)}
  vitest: ${JSON.stringify(WORKER_TEMPLATE_DEV_DEPENDENCIES.vitest)}

# Approve build scripts needed by the generated Worker's dependencies.
allowBuilds:
  esbuild: true
  workerd: true
`;
}

export function cfDependencyRange(version: string): string {
	return /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version)
		? `^${version}`
		: "latest";
}

function renderCloudflareConfig(options: WorkerTemplateOptions): string {
	return `import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		name: ${JSON.stringify(options.name)},
		compatibilityDate: ${JSON.stringify(options.compatibilityDate)},
		entrypoint,
		observability: {
			enabled: true,
			logs: { enabled: true },
			traces: { enabled: true, headSamplingRate: 0.05 },
			issues: { enabled: true },
		},
		env: {
			WORLD: bindings.text("World"),
		},
	},
});
`;
}

function renderViteConfig(): string {
	return `import workersLint from "@cloudflare/oxlint-config/vite-plus";
import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite-plus";

export default defineConfig({
	plugins: [cloudflare()],
	fmt: { useTabs: true },
	lint: {
		extends: [workersLint],
		env: workersLint.env,
		ignorePatterns: workersLint.ignorePatterns,
		options: { typeAware: true, typeCheck: true },
		overrides: [
			{
				// \`import * as entrypoint\` lets defineConfig infer the Worker's types.
				// cf only reads the entrypoint's path and doesn't load the module.
				files: ["cloudflare.config.ts"],
				rules: { "import/no-namespace": "off" },
			},
			{
				// Workers Logs captures console output from the Worker.
				files: ["src/**"],
				rules: {
					"no-console": ["error", { allow: ["log", "warn", "error"] }],
				},
			},
		],
	},
});
`;
}

function renderVitestConfig(): string {
	return `import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vite-plus";

export default defineConfig({
	plugins: [cloudflareTest({ config: true })],
});
`;
}

function renderTest(): string {
	return `import { exports } from "cloudflare:workers";
import { expect, it } from "vite-plus/test";

it("responds using the configured Worker binding", async () => {
	const response = await exports.default.fetch("https://example.com/");
	expect(response.status).toBe(200);
	expect(await response.text()).toBe("Hello World!");
});
`;
}

function renderEntrypoint(): string {
	return `import { env } from "cloudflare:workers";

export default {
	fetch(): Response {
		return new Response(\`Hello \${env.WORLD}!\`);
	},
} satisfies ExportedHandler;
`;
}

function renderPackageJson(options: WorkerTemplateOptions): string {
	const packageJson = {
		name: options.name,
		private: true,
		type: "module",
		scripts: {
			dev: "cf dev",
			build: "cf build",
			deploy: "cf deploy",
			check: "cf workers types && vp check",
			format: "vp fmt",
			test: options.downloaded ? "vp test --passWithNoTests" : "vp test",
			typecheck: "cf workers types && vp check --no-fmt --no-lint",
		},
		devDependencies: {
			"@cloudflare/oxlint-config":
				WORKER_TEMPLATE_DEV_DEPENDENCIES["@cloudflare/oxlint-config"],
			"@cloudflare/vite-plugin":
				WORKER_TEMPLATE_DEV_DEPENDENCIES["@cloudflare/vite-plugin"],
			"@cloudflare/vitest-plugin":
				WORKER_TEMPLATE_DEV_DEPENDENCIES["@cloudflare/vitest-plugin"],
			cf: cfDependencyRange(options.cfVersion),
			typescript: WORKER_TEMPLATE_DEV_DEPENDENCIES.typescript,
			vite: WORKER_TEMPLATE_DEV_DEPENDENCIES.vite,
			"vite-plus": WORKER_TEMPLATE_DEV_DEPENDENCIES["vite-plus"],
			vitest: WORKER_TEMPLATE_DEV_DEPENDENCIES.vitest,
		},
		...(options.packageManager === "pnpm"
			? {}
			: {
					[options.packageManager === "yarn" ? "resolutions" : "overrides"]: {
						vite: WORKER_TEMPLATE_DEV_DEPENDENCIES.vite,
						vitest: WORKER_TEMPLATE_DEV_DEPENDENCIES.vitest,
					},
				}),
		// Stricter than cf's own range: vite-plus requires ^24.11.0 on Node.js 24.
		engines: { node: "^22.19.0 || ^24.11.0 || >=26.0.0" },
	};
	return `${JSON.stringify(packageJson, null, "\t")}\n`;
}

function renderTsconfig(): string {
	const tsconfig = {
		compilerOptions: {
			target: "es2024",
			lib: ["es2024"],
			module: "preserve",
			moduleResolution: "bundler",
			types: ["@cloudflare/vitest-plugin/types"],
			strict: true,
			noEmit: true,
			allowImportingTsExtensions: true,
			isolatedModules: true,
			verbatimModuleSyntax: true,
			skipLibCheck: true,
		},
		include: ["src", "test", "cloudflare.config.ts", ".cloudflare/types"],
	};
	// Keep string arrays compact so the new project passes `vp check`.
	const json = JSON.stringify(tsconfig, null, "\t").replace(
		/\[\n(?:\s*"(?:[^"\\]|\\.)*",?\n)+\s*\]/g,
		(array) => {
			const values = JSON.parse(array) as string[];
			return `[${values.map((value) => JSON.stringify(value)).join(", ")}]`;
		}
	);
	return `${json}\n`;
}

function renderGitignore(): string {
	return `node_modules/
dist/
.cloudflare/
.wrangler/
.vitest/
.dev.vars*
!.dev.vars.example
.env*
!.env.example
*.log
.DS_Store
`;
}
