import { spawn } from "node:child_process";
import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { delimiter, join } from "node:path";
import { pathToFileURL } from "node:url";
import { runInTempDir, seed } from "@cloudflare/workers-utils/test-helpers";
import { describe, it, vi } from "vite-plus/test";

const loader = pathToFileURL(
	createRequire(import.meta.url).resolve("tsx")
).href;
const installSource = new URL(
	"../../commands/self-update/install.ts",
	import.meta.url
);
const cliExitSource = new URL("../../lib/cli-exit.ts", import.meta.url);

async function seedFakeUpdate(cwd: string, stall = false): Promise<string> {
	const fakeBin = join(cwd, "fake-bin");
	// Mirrors @npmcli/arborist/lib/signal-handling.js: retire the binary,
	// unload the signal listeners on the first interrupt, roll back, then
	// re-raise SIGINT. A second SIGINT, SIGHUP, or SIGKILL mid-rollback
	// would kill the process before the retired binary is restored.
	await seed({
		"installed/bin/cf": "original-cf-binary\n",
		"fake-bin/npm": `#!/usr/bin/env node
const fs = require("node:fs");
const path = require("node:path");
const root = ${JSON.stringify(cwd)};
const binPath = path.join(root, "installed", "bin", "cf");
const retiredPath = path.join(root, "installed", "bin", ".cf-retired");
fs.renameSync(binPath, retiredPath);
const signals = ["SIGINT", "SIGTERM", "SIGHUP"];
const onSignal = (sig) => {
  for (const name of signals) {
    process.removeListener(name, handlers[name]);
  }
  fs.writeFileSync(path.join(root, "npm-signaled"), sig);
  const rollback = () => {
    fs.renameSync(retiredPath, binPath);
    fs.writeFileSync(path.join(root, "npm-rolled-back"), "true");
    process.kill(process.pid, sig);
    setTimeout(() => {}, 500);
  };
  if (${stall}) {
    const wait = setInterval(() => {
      if (fs.existsSync(path.join(root, "resume-rollback"))) {
        clearInterval(wait);
        rollback();
      }
    }, 10);
  } else {
    setTimeout(rollback, 150);
  }
};
const handlers = {};
for (const name of signals) {
  handlers[name] = () => onSignal(name);
  process.on(name, handlers[name]);
}
fs.writeFileSync(path.join(root, "npm-ready"), String(process.pid));
setInterval(() => {}, 1000);
`,
		"parent.mts": `
import { CliExit } from ${JSON.stringify(cliExitSource.href)};
import { runUpdate } from ${JSON.stringify(installSource.href)};
try {
  await runUpdate({
    scope: "global",
    cwd: process.cwd(),
    command: ["npm", "install", "--global", "cf@latest"],
  });
  process.exit(0);
} catch (error) {
  if (error instanceof CliExit) {
    process.exit(error.code);
  }
  throw error;
}
`,
	});
	chmodSync(join(fakeBin, "npm"), 0o755);
	return fakeBin;
}

describe.skipIf(process.platform === "win32")(
	"POSIX cf self-update interrupt cleanup",
	() => {
		runInTempDir();

		it("reports cancellation while rollback is stalled and sends no second interrupt", async ({
			expect,
		}) => {
			const cwd = process.cwd();
			const fakeBin = await seedFakeUpdate(cwd, true);
			const parent = spawn(
				process.execPath,
				["--import", loader, "parent.mts"],
				{
					cwd,
					env: {
						...process.env,
						PATH: `${fakeBin}${delimiter}${process.env.PATH ?? ""}`,
					},
					stdio: ["ignore", "ignore", "pipe"],
				}
			);
			let stderr = "";
			parent.stderr?.setEncoding("utf8").on("data", (chunk: string) => {
				stderr += chunk;
			});
			const completed = new Promise<number | null>((resolve, reject) => {
				parent.once("error", reject);
				parent.once("close", (code) => resolve(code));
			});
			let fakeNpmPid: number | undefined;
			try {
				await vi.waitFor(() => expect(existsSync("npm-ready")).toBe(true), {
					timeout: 10_000,
				});
				fakeNpmPid = Number(readFileSync("npm-ready", "utf8"));
				expect(existsSync("installed/bin/cf")).toBe(false);
				expect(existsSync("installed/bin/.cf-retired")).toBe(true);

				// First interrupt starts rollback; a second interrupt shortly after
				// must not forward a second SIGINT or SIGKILL that aborts rollback.
				expect(parent.kill("SIGINT")).toBe(true);
				await vi.waitFor(() =>
					expect(stderr).toContain(
						"Cancellation requested; waiting for the package manager to exit."
					)
				);
				await vi.waitFor(() => expect(existsSync("npm-signaled")).toBe(true), {
					timeout: 5_000,
				});
				expect(parent.kill("SIGINT")).toBe(true);
				expect(parent.exitCode).toBeNull();
				expect(existsSync("npm-rolled-back")).toBe(false);
				writeFileSync("resume-rollback", "");

				expect(await completed).toBe(130);
				expect(existsSync("npm-rolled-back")).toBe(true);
				expect(existsSync("installed/bin/cf")).toBe(true);
				expect(existsSync("installed/bin/.cf-retired")).toBe(false);
				expect(stderr.match(/Cancellation requested/g)).toHaveLength(1);
			} finally {
				if (parent.exitCode === null && parent.signalCode === null) {
					parent.kill("SIGKILL");
					await completed.catch(() => {});
				}
				if (fakeNpmPid !== undefined) {
					try {
						process.kill(-fakeNpmPid, "SIGKILL");
					} catch {
						// Already exited.
					}
				}
			}
		});

		it("lets detached rollback complete if the terminal closes with SIGHUP after SIGINT", async ({
			expect,
		}) => {
			const cwd = process.cwd();
			const fakeBin = await seedFakeUpdate(cwd);
			const parent = spawn(
				process.execPath,
				["--import", loader, "parent.mts"],
				{
					cwd,
					env: {
						...process.env,
						PATH: `${fakeBin}${delimiter}${process.env.PATH ?? ""}`,
					},
					stdio: "ignore",
				}
			);
			const completed = new Promise<void>((resolve, reject) => {
				parent.once("error", reject);
				parent.once("close", () => resolve());
			});
			let fakeNpmPid: number | undefined;
			try {
				await vi.waitFor(() => expect(existsSync("npm-ready")).toBe(true), {
					timeout: 10_000,
				});
				fakeNpmPid = Number(readFileSync("npm-ready", "utf8"));

				expect(parent.kill("SIGINT")).toBe(true);
				await vi.waitFor(() => expect(existsSync("npm-signaled")).toBe(true), {
					timeout: 5_000,
				});
				expect(parent.kill("SIGHUP")).toBe(true);
				await completed;

				await vi.waitFor(
					() => expect(existsSync("npm-rolled-back")).toBe(true),
					{ timeout: 5_000 }
				);
				expect(existsSync("installed/bin/cf")).toBe(true);
				expect(existsSync("installed/bin/.cf-retired")).toBe(false);
			} finally {
				if (parent.exitCode === null && parent.signalCode === null) {
					parent.kill("SIGKILL");
					await completed.catch(() => {});
				}
				if (fakeNpmPid !== undefined) {
					try {
						process.kill(-fakeNpmPid, "SIGKILL");
					} catch {
						// Already exited.
					}
				}
			}
		});
	}
);
