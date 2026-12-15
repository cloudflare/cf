import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vite-plus/test";
import { findKnownImpl } from "../../../commands/dev/known-impls.js";
import {
	delegateInvocation,
	normalizeSpawnExit,
	shouldRelaySignal,
	spawnImpl,
} from "../../../commands/dev/spawn.js";
import type { DiscoveredImpl } from "../../../commands/dev/discover.js";
import type { KnownImpl } from "../../../commands/dev/known-impls.js";

describe("delegateInvocation", () => {
	it("runs a delegate from a Yarn cache zip through Node", () => {
		// A PnP project's delegate lives inside its cache zip, which can't be
		// executed: only the PnP runtime can read it, so Node runs it.
		expect(
			delegateInvocation(
				"/home/me/.yarn/berry/cache/wrangler-npm-4.173.1-abc-10c0.zip/node_modules/wrangler/bin/cf-wrangler.js",
				["build", "--outdir", "dist"]
			)
		).toEqual({
			command: process.execPath,
			args: [
				"/home/me/.yarn/berry/cache/wrangler-npm-4.173.1-abc-10c0.zip/node_modules/wrangler/bin/cf-wrangler.js",
				"build",
				"--outdir",
				"dist",
			],
		});
	});

	it("executes a delegate on disk itself", () => {
		expect(
			delegateInvocation(
				"/tmp/project/node_modules/wrangler/bin/cf-wrangler.js",
				["dev"]
			)
		).toEqual({
			command: "/tmp/project/node_modules/wrangler/bin/cf-wrangler.js",
			args: ["dev"],
		});
	});
});

describe("spawnImpl", () => {
	function makeFakeImpl(
		script: string,
		binaryName = "cf-wrangler.js"
	): DiscoveredImpl {
		const dir = mkdtempSync(join(tmpdir(), "cf spawn test "));
		const binPath = join(dir, binaryName);
		writeFileSync(binPath, `#!/usr/bin/env node\n${script}\n`);
		chmodSync(binPath, 0o755);

		const impl = findKnownImpl("wrangler");
		if (!impl) {
			throw new Error("Missing known Node implementation");
		}
		return { impl, binary: binPath, manifestPath: "(test)" };
	}

	it("returns 0 when the impl exits 0", async () => {
		const fake = makeFakeImpl("process.exit(0)");
		const result = await spawnImpl(fake, "dev", []);
		expect(result).toEqual({ exitCode: 0 });
	});

	it("propagates a non-zero exit code from the impl", async () => {
		const fake = makeFakeImpl("process.exit(42)");
		const result = await spawnImpl(fake, "dev", []);
		expect(result).toEqual({ exitCode: 42 });
	});

	it.each([
		["cf-wrangler.js", "dev"],
		["cf-wrangler.js", "build"],
	] as const)(
		"forwards arguments to the %s Node implementation for %s without a shell",
		async (binaryName, verb) => {
			const argFile = join(
				mkdtempSync(join(tmpdir(), "cf-spawn-args-")),
				"argv"
			);
			const fake = makeFakeImpl(
				`require("node:fs").writeFileSync(${JSON.stringify(argFile)}, JSON.stringify(process.argv.slice(2)))`,
				binaryName
			);

			await spawnImpl(fake, verb, ["--label", "two words", "a&b"]);

			expect(JSON.parse(readFileSync(argFile, "utf-8"))).toEqual([
				verb,
				"--label",
				"two words",
				"a&b",
			]);
		}
	);

	it("preserves PATH and environment overrides", async () => {
		const envFile = join(mkdtempSync(join(tmpdir(), "cf-spawn-path-")), "env");
		const fake = makeFakeImpl(
			`require("node:fs").writeFileSync(${JSON.stringify(envFile)}, JSON.stringify([process.env.PATH, process.env.CF_TEST_ENV]))`
		);

		await spawnImpl(fake, "dev", [], { env: { CF_TEST_ENV: "override" } });

		expect(JSON.parse(readFileSync(envFile, "utf8"))).toEqual([
			process.env.PATH,
			"override",
		]);
	});

	it.each([
		["cf-wrangler.js", false],
		["cf-wrangler.js", true],
	] as const)(
		"inherits registry settings without rewriting them for %s (configured: %s)",
		async (binaryName, configured) => {
			const envFile = join(mkdtempSync(join(tmpdir(), "cf-spawn-env-")), "env");
			const registryEnv = {
				CLOUDFLARE_DEV_REGISTRY_PATH: configured
					? "canonical registry"
					: undefined,
				CLOUDFLARE_REGISTRY_PATH: configured ? "legacy cf registry" : undefined,
				WRANGLER_REGISTRY_PATH: configured ? "wrangler registry" : undefined,
				MINIFLARE_REGISTRY_PATH: configured
					? "legacy miniflare registry"
					: undefined,
			};
			for (const [name, value] of Object.entries(registryEnv)) {
				vi.stubEnv(name, value);
			}
			const fake = makeFakeImpl(
				`require("node:fs").writeFileSync(${JSON.stringify(envFile)}, JSON.stringify(${JSON.stringify(Object.keys(registryEnv))}.map(name => process.env[name])))`,
				binaryName
			);
			await spawnImpl(fake, "dev", []);

			expect(JSON.parse(readFileSync(envFile, "utf8"))).toEqual(
				Object.values(registryEnv).map((value) => value ?? null)
			);
		}
	);

	it("throws when the impl has no resolved binary", async () => {
		const impl: KnownImpl = {
			ecosystem: "npm",
			pkg: "test-implementation",
			description: "Test fixture",
			manifest: "package.json",
			binary: () => null,
			installCommands: ["npm install a", "pnpm add a", "yarn add a"],
		};
		const broken: DiscoveredImpl = {
			impl,
			binary: null,
			manifestPath: "(test)",
		};

		// The handler in commands/dev/index.ts pre-checks for a null
		// binary, but spawnImpl itself is documented to be safe to
		// call without re-deriving the precondition. The message
		// surfaces the install hint so the user has a recovery path.
		await expect(spawnImpl(broken, "dev", [])).rejects.toThrow(
			"binary not found.\nTry: `npm install a`, `pnpm add a`, or `yarn add a`"
		);
	});

	it("reports a missing executable and restores signal listeners", async () => {
		const fake = makeFakeImpl("process.exit(0)");
		fake.binary = join(
			mkdtempSync(join(tmpdir(), "cf-missing-bin-")),
			"missing"
		);
		const sigintListeners = process.listenerCount("SIGINT");
		const sigtermListeners = process.listenerCount("SIGTERM");
		const execution = spawnImpl(fake, "dev", []);
		if (process.platform === "win32") {
			// cmd.exe reports a missing extensionless command as a failed exit.
			await expect(execution).resolves.toEqual({ exitCode: 1 });
		} else {
			await expect(execution).rejects.toMatchObject({ code: "ENOENT" });
		}
		expect(process.listenerCount("SIGINT")).toBe(sigintListeners);
		expect(process.listenerCount("SIGTERM")).toBe(sigtermListeners);
	});

	it.skipIf(process.platform === "win32").each(["cf-wrangler.js"])(
		"maps signal-killed exits from %s to 128 + signal_number",
		async (binaryName) => {
			const fake = makeFakeImpl(
				'process.kill(process.pid, "SIGTERM")',
				binaryName
			);
			const result = await spawnImpl(fake, "dev", []);
			expect(result).toEqual({ exitCode: 143, signal: "SIGTERM" });
		}
	);
});

describe("normalizeSpawnExit", () => {
	it.each([
		[0, null, undefined, { exitCode: 0 }],
		[null, "SIGINT", undefined, { exitCode: 130, signal: "SIGINT" }],
		[0, null, "SIGINT", { exitCode: 0, signal: "SIGINT" }],
		[null, "SIGTERM", undefined, { exitCode: 143, signal: "SIGTERM" }],
		[null, "SIGKILL", undefined, { exitCode: 137, signal: "SIGKILL" }],
		[null, "SIGKILL", "SIGINT", { exitCode: 137, signal: "SIGKILL" }],
	] as const)(
		"normalizes code %s, observed signal %s, and forwarded signal %s",
		(code, signal, forwardedSignal, expected) => {
			expect(normalizeSpawnExit(code, signal, forwardedSignal)).toEqual(
				expected
			);
		}
	);
});

describe("shouldRelaySignal", () => {
	it("does not resend Ctrl+C to a Windows child", () => {
		expect(shouldRelaySignal("SIGINT", "win32")).toBe(false);
		expect(shouldRelaySignal("SIGTERM", "win32")).toBe(true);
		expect(shouldRelaySignal("SIGINT", "linux")).toBe(true);
	});
});
