import path from "node:path";
import { defineConfig } from "vite-plus";

const root = import.meta.dirname;

const compatibilityTests = {
	root,
	test: {
		name: "compatibility",
		clearMocks: false,
		// The setup file mocks cf's `ci-info`, but workers-auth's prompts check a
		// copy bundled into workers-utils. `CI=false` disables that copy too.
		env: { TZ: "UTC", CI: "false" },
		testTimeout: 15_000,
		pool: "forks" as const,
		isolate: false,
		retry: 0,
		include: ["**/__tests__/**/*.test.ts", "**/__tests__/**/*.test.tsx"],
		exclude: ["**/node_modules/**", "**/__tests__/upstream/unported-*.test.ts"],
		setupFiles: path.resolve(root, "src/__tests__/vitest.setup.ts"),
		globalSetup: path.resolve(root, "src/__tests__/vitest.global.ts"),
		globals: true,
		unstubEnvs: true,
		server: {
			deps: {
				// workers-utils/test-helpers imports Vitest hooks. Inline it so the
				// vitest → vite-plus/test alias applies; native loading bypasses it
				// and fails with "Vitest failed to find the runner".
				inline: ["@cloudflare/workers-utils"],
			},
		},
	},
	resolve: {
		alias: [
			// Match only the package root: workers-utils also imports Undici internals.
			{
				find: /^undici$/,
				replacement: path.resolve(root, "src/__tests__/helpers/undici-mock.ts"),
			},
			{
				// Keep internal imports on the same initialized copy as the mock's exports.
				find: /^undici\//,
				replacement: path.join(root, "node_modules/undici/"),
			},
			{ find: "vitest", replacement: "vite-plus/test" },
			// The Workflow peer fixture must use the exact Miniflare build cf
			// embeds for local routing. Resolve it from the cli package so tests
			// and cf cannot accidentally join the registry with different builds.
			{
				find: "miniflare",
				replacement: path.resolve(root, "../cli/node_modules/miniflare"),
			},
			// A few Wrangler tests exercise cf internals, but relative imports
			// across workspace package boundaries are forbidden. Keep these
			// test-only entries out of cf's published exports.
			{
				find: "cf/d1-migrations-bookkeeping",
				replacement: path.resolve(
					root,
					"../cli/src/commands/d1/migrations/bookkeeping.ts"
				),
			},
			{
				find: "cf/oauth",
				replacement: path.resolve(root, "../cli/src/lib/oauth/index.ts"),
			},
			// Exercise the compiled CLI. Test-sensitive runtime boundaries are
			// kept external by Vite+ Pack, so aliases and vi.mock can still replace
			// prompts, CI detection, and process spawning deterministically.
			{ find: "cf", replacement: path.resolve(root, "../cli/dist/index.mjs") },
			// Route every `@clack/prompts` import (including transitive ones
			// from cf's source) through a bridge module that consumes the
			// shared mock-dialogs queues. Vite resolve.alias hits before
			// node_modules resolution, so this works regardless of where in
			// the workspace the importer lives — vi.mock alone wouldn't
			// intercept cf's `import * as clack from "@clack/prompts"`.
			{
				find: "@clack/prompts",
				replacement: path.resolve(root, "src/__tests__/helpers/clack-mock.ts"),
			},
		],
	},
};

export default defineConfig({
	run: {
		tasks: {
			"task:test": {
				command: "vp test run",
				dependsOn: ["cf#task:build:test"],
				cache: false,
			},
			"task:test:watch": {
				command: "vp test watch",
				dependsOn: ["cf#task:build:test"],
				cache: false,
			},
		},
	},
	test: {
		projects: [
			compatibilityTests,
			{
				root,
				test: {
					name: "upstream-inventory",
					pool: "forks",
					isolate: false,
					include: ["**/__tests__/upstream/unported-*.test.ts"],
				},
			},
		],
	},
});
