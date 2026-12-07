import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, describe, it, vi } from "vite-plus/test";

const processModule = pathToFileURL(
	resolve(import.meta.dirname, "../../lib/process.ts")
).href;

// Behaves like npm's arborist: the first SIGINT starts a rollback and restores
// the default handler, so a second SIGINT ends the process before it finishes.
const fakePackageManager = (marker: string) => `
const { writeFileSync } = require("node:fs");
process.once("SIGINT", () => {
	process.removeAllListeners("SIGINT");
	setTimeout(() => {
		writeFileSync(${JSON.stringify(marker)}, "rolled back");
		process.exit(130);
	}, 500);
});
console.log("ready");
setInterval(() => {}, 1000);
`;

// Mirrors how `cf update` runs the package manager: not detached, so it shares
// the terminal's foreground process group, with signals forwarded.
const harness = (childScript: string) => `
import { spawn } from "node:child_process";
import { createChildProcessController } from ${JSON.stringify(processModule)};
const child = spawn(process.execPath, [${JSON.stringify(childScript)}], {
	stdio: ["inherit", "inherit", "inherit"],
});
const { code } = await createChildProcessController(child, {
	forwardSignals: true,
}).exited;
process.exit(code ?? 1);
`;

describe.skipIf(process.platform === "win32")(
	"a child sharing the foreground process group",
	() => {
		let dir: string | undefined;

		afterEach(() => {
			if (dir) {
				rmSync(dir, { recursive: true, force: true });
				dir = undefined;
			}
		});

		it("receives one SIGINT, so it can finish its rollback, when Ctrl+C is pressed", async ({
			expect,
		}) => {
			dir = mkdtempSync(join(tmpdir(), "cf-sigint-"));
			const marker = join(dir, "rolled-back");
			const childScript = join(dir, "child.cjs");
			const harnessScript = join(dir, "harness.mts");
			writeFileSync(childScript, fakePackageManager(marker));
			writeFileSync(harnessScript, harness(childScript));

			// A new session leader gives the harness its own process group, which
			// stands in for the terminal's foreground group.
			const runner = spawn(
				process.execPath,
				["--import", "tsx", harnessScript],
				{
					cwd: resolve(import.meta.dirname, "../../.."),
					detached: true,
					stdio: ["ignore", "pipe", "inherit"],
				}
			);
			const exited = new Promise<void>((done) => {
				runner.once("exit", () => {
					done();
				});
			});
			await new Promise<void>((ready, fail) => {
				runner.once("error", fail);
				runner.stdout.on("data", (chunk: Buffer) => {
					if (chunk.toString().includes("ready")) {
						ready();
					}
				});
			});

			// Ctrl+C: the terminal sends SIGINT to every process in the group.
			process.kill(-runner.pid!, "SIGINT");
			await exited;

			// The rollback takes 500ms; give it time to finish if it was allowed to.
			await vi
				.waitFor(() => expect(existsSync(marker)).toBe(true), {
					timeout: 3_000,
				})
				.catch(() => {});
			expect(existsSync(marker)).toBe(true);
		}, 15_000);
	}
);
