import { writeFile } from "node:fs/promises";
import {
	mockConsoleMethods,
	runInTempDir,
} from "@cloudflare/workers-utils/test-helpers";
import { describe, expect, it } from "vite-plus/test";
import { runCf } from "./helpers/run-cf.js";

/**
 * Integration tests for the `--local` / `--persist-to` global flags,
 * exercised via a real `runMain` invocation.
 *
 * `--local` stands on its own now — there is no endpoint to supply,
 * because cf spawns its own Miniflare. Dispatch (and therefore workerd)
 * is covered in `lib/local-e2e.test.ts`; only the `--dry-run` route check
 * here starts a throwaway local runtime.
 */
describe("--local flag middleware", () => {
	// Isolate cf's global config dir (HOME / XDG_CONFIG_HOME) so a
	// developer's stored OAuth token doesn't authenticate the
	// "unset --local" case below and turn its expected rejection into a
	// success. Also gives each test a scratch cwd for `--persist-to` to
	// resolve against.
	runInTempDir();

	it("accepts --local --dry-run and checks the route like a real local run", async () => {
		// The middleware accepts the pair; the dry run then fails as the real
		// run would, because the local explorer has no GET /zones route.
		await expect(
			runCf(["zones", "list", "--local", "--persist-to", "state", "--dry-run"])
		).rejects.toThrow(
			"This command has no local equivalent. Re-run without --local to use the Cloudflare API. The local explorer API does not implement GET /zones."
		);
	}, 60_000);

	it("rejects the removed --local-endpoint flag", async () => {
		await expect(
			runCf([
				"zones",
				"list",
				"--local",
				"--local-endpoint",
				"http://127.0.0.1:8787",
			])
		).rejects.toThrow(/Unknown argument/);
	});

	it("rejects --persist-to without --local", async () => {
		await expect(
			runCf(["zones", "list", "--persist-to", "state"])
		).rejects.toThrow(/--persist-to can only be used with --local/);
	});

	it("rejects an empty --persist-to value", async () => {
		await expect(
			runCf(["zones", "list", "--local", "--persist-to", "", "--dry-run"])
		).rejects.toThrow(/--persist-to requires a non-empty directory/);
	});

	it.each([
		["root", ["--local", "--help"]],
		["hand-written command", ["auth", "--local", "--help"]],
	] as const)("allows --local with %s help", async (_name, args) => {
		await expect(runCf([...args])).resolves.toEqual({ exitCode: 0 });
	});

	it.each([
		["auth", ["auth", "whoami"]],
		["login", ["login"]],
		["whoami", ["whoami"]],
		["build", ["build"]],
		["complete", ["complete"]],
		["deploy", ["deploy"]],
		["dev", ["dev"]],
		["schema", ["schema"]],
		["tools", ["tools"]],
	] as const)(
		"rejects --local for the hand-written %s root",
		async (command, args) => {
			await expect(runCf([...args, "--local"])).rejects.toThrow(
				`--local is not supported by cf ${command}.`
			);
		}
	);

	it.each(["--local=false", "--no-local"])(
		"rejects explicit %s for cf dev",
		async (flag) => {
			await expect(runCf(["dev", flag])).rejects.toThrow(
				"--local is not supported by cf dev."
			);
		}
	);

	it.each([["--local:file", "local.txt"], ["--local:file=local.txt"]])(
		"rejects %s for cf dev even when the file contains false",
		async (...args) => {
			await writeFile("local.txt", "false");
			await expect(runCf(["dev", ...args])).rejects.toThrow(
				"--local is not supported by cf dev."
			);
		}
	);

	it.each([
		["dev", "--persist-to", "state"],
		["--persist-to", "state", "dev"],
		["dev", "--persist-to=state"],
		["dev", "--persist-to", ""],
	])("rejects unsupported cf dev arguments: %j", async (...args) => {
		await expect(runCf(args)).rejects.toThrow(
			"--persist-to is not supported by cf dev."
		);
	});

	it.each(["--help", "-h"])(
		"allows cf dev --persist-to with %s",
		async (help) => {
			await expect(
				runCf(["dev", "--persist-to", "state", help])
			).resolves.toEqual({ exitCode: 0 });
		}
	);

	describe("cf dev help (issue #834)", () => {
		const std = mockConsoleMethods();

		it.each([
			["cf dev --help", ["dev", "--help"]],
			[
				"cf dev --persist-to state --help",
				["dev", "--persist-to", "state", "--help"],
			],
		] as const)(
			"does not list unsupported local flags in %s",
			async (_name, args) => {
				await expect(runCf([...args])).resolves.toEqual({ exitCode: 0 });

				expect(std.out).toContain("cf dev starts the appropriate");
				expect(std.out).not.toContain("Use local resource simulations");
				expect(std.out).not.toContain("--persist-to");
			}
		);
	});

	it("leaves unknown commands with --local to yargs", async () => {
		await expect(runCf(["typoo", "--local"])).rejects.toThrow(
			"Unknown command: typoo"
		);
	});

	it("allows --no-local for hand-written commands other than dev", async () => {
		await expect(runCf(["schema", "ai", "run", "--no-local"])).resolves.toEqual(
			{ exitCode: 0 }
		);
	});
});
