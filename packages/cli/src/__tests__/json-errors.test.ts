import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { writeAuthConfigFile } from "@cloudflare/workers-auth/cf";
import { runInTempDir, seed } from "@cloudflare/workers-utils/test-helpers";
import { http, HttpResponse } from "msw/http";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import * as local from "../lib/local.js";
import { mockOutputStreams } from "./helpers/capture-output.js";
import { server, setupMsw, TEST_BASE_URL } from "./helpers/msw.js";
import { runCf } from "./helpers/run-cf.js";

const ciInfo = vi.hoisted(() => ({ isCI: false }));
vi.mock("ci-info", () => ({ default: ciInfo }));

describe("automatic error output", () => {
	runInTempDir();
	setupMsw();
	const output = mockOutputStreams();
	const originalStdinTTY = Object.getOwnPropertyDescriptor(
		process.stdin,
		"isTTY"
	);
	function setStdinTTY(isTTY: boolean) {
		Object.defineProperty(process.stdin, "isTTY", {
			configurable: true,
			value: isTTY,
		});
	}
	afterEach(() => {
		if (originalStdinTTY) {
			Object.defineProperty(process.stdin, "isTTY", originalStdinTTY);
		} else {
			Reflect.deleteProperty(process.stdin, "isTTY");
		}
		ciInfo.isCI = false;
	});
	const env = {
		CLOUDFLARE_API_TOKEN: "test-token",
		CLOUDFLARE_API_BASE_URL: TEST_BASE_URL,
		CLOUDFLARE_ACCOUNT_ID: "test-account",
		DEBUG: undefined,
		CF_SEND_TELEMETRY: "false",
	};
	const namespaces = `${TEST_BASE_URL}/accounts/test-account/storage/kv/namespaces`;
	const list = ["kv", "namespaces", "list"];
	const get = ["kv", "keys", "get", "key", "--namespace-id", "ns-1"];
	const failure = {
		success: false,
		errors: [{ code: 10000, message: "Forbidden" }],
		messages: [{ code: 123, message: "Check the token scope" }],
	};

	it.each([
		{ args: list, url: namespaces },
		{ args: get, url: `${namespaces}/ns-1/values/key` },
	])("preserves API diagnostics for $args", async ({ args, url }) => {
		server.use(
			http.get(url, () => HttpResponse.json(failure, { status: 403 }))
		);
		await expect(runCf([...args, "--quiet"], env)).rejects.toThrow();
		expect(output.out).toBe("");
		expect(JSON.parse(output.err)).toEqual({
			error: {
				kind: "api",
				message: "Forbidden",
				status: 403,
				errors: failure.errors,
				messages: failure.messages,
				hint: "CLOUDFLARE_API_TOKEN takes precedence over OAuth. Check the token's permissions and account access.",
			},
		});
	});

	it("keeps the permissions hint for a raw endpoint returning the same code", async () => {
		const message = "You have exceeded your daily read quota.";
		const errors = [{ code: 10037, message }];
		server.use(
			http.get(`${namespaces}/ns-1/values/key`, () =>
				HttpResponse.json({ success: false, errors }, { status: 403 })
			)
		);
		await expect(runCf([...get, "--quiet"], env)).rejects.toThrow();
		expect(output.out).toBe("");
		expect(JSON.parse(output.err).error).toEqual({
			kind: "api",
			message,
			status: 403,
			errors,
			messages: [],
			hint: "CLOUDFLARE_API_TOKEN takes precedence over OAuth. Check the token's permissions and account access.",
		});
	});

	it("points OAuth users to the selected profile and product on 403", async () => {
		writeAuthConfigFile(
			{
				oauth_token: "oauth-token",
				refresh_token: "refresh-token",
				expiration_time: new Date(Date.now() + 3_600_000).toISOString(),
			},
			"work"
		);
		server.use(
			http.get(namespaces, () =>
				HttpResponse.json(failure, {
					status: 403,
					headers: { "CF-Ray": "0123456789abcdef-SJC" },
				})
			)
		);
		await expect(
			runCf([...list, "--profile", "work", "--quiet"], {
				...env,
				CLOUDFLARE_API_TOKEN: undefined,
				CF_API_TOKEN: undefined,
			})
		).rejects.toThrow();
		expect(JSON.parse(output.err).error).toMatchObject({
			status: 403,
			cfRay: "0123456789abcdef-SJC",
			hint: "Using OAuth (profile: work). Check account access with 'cf auth whoami --profile=work' and grants with 'cf auth scopes --filter kv --profile=work'.",
		});
		expect(output.err).not.toContain("oauth-token");
	});

	it("remembers the token variable after restoring the project environment", async () => {
		await seed({ ".env": "CLOUDFLARE_API_TOKEN=dotenv-token" });
		server.use(
			http.get(namespaces, () => HttpResponse.json(failure, { status: 403 }))
		);
		await expect(
			runCf([...list, "--quiet"], {
				...env,
				CLOUDFLARE_API_TOKEN: undefined,
				CF_API_TOKEN: undefined,
			})
		).rejects.toThrow();
		expect(process.env.CLOUDFLARE_API_TOKEN).toBeUndefined();
		expect(JSON.parse(output.err).error.hint).toContain(
			"CLOUDFLARE_API_TOKEN takes precedence"
		);
		expect(output.err).not.toContain("dotenv-token");
	});

	it("names the alias when it supplied the API token", async () => {
		server.use(
			http.get(namespaces, () => HttpResponse.json(failure, { status: 403 }))
		);
		await expect(
			runCf([...list, "--quiet"], {
				...env,
				CLOUDFLARE_API_TOKEN: undefined,
				CF_API_TOKEN: "alias-token",
			})
		).rejects.toThrow();
		expect(
			JSON.parse(String(output.err.split("\n").at(-1))).error.hint
		).toContain("CF_API_TOKEN takes precedence");
		expect(output.err).not.toContain("alias-token");
	});

	it("includes a login hint for HTTP 401 errors", async () => {
		server.use(
			http.get(namespaces, () => HttpResponse.json(failure, { status: 401 }))
		);
		await expect(runCf([...list, "--quiet"], env)).rejects.toThrow();
		expect(JSON.parse(output.err).error).toMatchObject({
			status: 401,
			hint: "Try running: cf auth login",
		});
	});

	it("preserves a redacted plain-text error from a raw endpoint", async () => {
		const token = "t".repeat(40);
		server.use(
			http.get(
				`${namespaces}/ns-1/values/key`,
				() =>
					new HttpResponse(`Unavailable for ${token}.`, {
						status: 503,
					})
			)
		);
		await expect(runCf([...get, "--quiet"], env)).rejects.toThrow();
		expect(output.out).toBe("");
		expect(JSON.parse(output.err).error).toMatchObject({
			kind: "api",
			message: "Unavailable for [REDACTED].",
			status: 503,
		});
	});

	it.each([
		{ args: list, url: namespaces },
		{ args: get, url: `${namespaces}/ns-1/values/key` },
	])("distinguishes transport failures for $args", async ({ args, url }) => {
		server.use(http.get(url, () => HttpResponse.error()));
		await expect(runCf(args, env)).rejects.toThrow();
		expect(JSON.parse(output.err)).toEqual({
			error: { kind: "transport", message: expect.any(String) },
		});
	});

	it("preserves the status of a failed envelope returned with HTTP 200", async () => {
		server.use(http.get(namespaces, () => HttpResponse.json(failure)));
		await expect(runCf(list, env)).rejects.toThrow();
		expect(JSON.parse(output.err).error).toMatchObject({
			kind: "api",
			status: 200,
		});
	});

	it.each([
		{
			mode: "agent",
			stdinTTY: true,
			stderrTTY: true,
			inCI: false,
			agent: "test-agent",
		},
		{
			mode: "CI",
			stdinTTY: true,
			stderrTTY: true,
			inCI: true,
			agent: undefined,
		},
		{
			mode: "piped stdin",
			stdinTTY: false,
			stderrTTY: true,
			inCI: false,
			agent: undefined,
		},
		{
			mode: "redirected stderr",
			stdinTTY: true,
			stderrTTY: false,
			inCI: false,
			agent: undefined,
		},
	])(
		"uses JSON in $mode mode",
		async ({ stdinTTY, stderrTTY, inCI, agent }) => {
			setStdinTTY(stdinTTY);
			output.setStderrTTY(stderrTTY);
			ciInfo.isCI = inCI;
			await expect(
				runCf(["--quiet", "--not-a-flag"], {
					...env,
					AI_AGENT: agent,
					CODEX_THREAD_ID: undefined,
				})
			).rejects.toThrow();
			expect(JSON.parse(output.err)).toEqual({
				error: {
					kind: "usage",
					message: expect.stringContaining("not-a-flag"),
				},
			});
		}
	);

	it("keeps pretty errors for interactive humans", async () => {
		setStdinTTY(true);
		output.setStderrTTY(true);
		await expect(
			runCf(["--quiet", "--not-a-flag"], {
				...env,
				AI_AGENT: undefined,
				CODEX_THREAD_ID: undefined,
			})
		).rejects.toThrow();
		expect(output.err).toContain("not-a-flag");
		expect(() => JSON.parse(output.err)).toThrow();
	});

	it("preserves explicit nonzero exits from handwritten commands", async () => {
		await expect(runCf(["pages", "deploy"], env)).resolves.toEqual({
			exitCode: 1,
		});
		expect(JSON.parse(output.err)).toEqual({
			error: {
				kind: "command",
				message: expect.stringContaining("Legacy Pages is not supported"),
			},
		});
	});

	it("reports a missing completion shell as a JSON error", async () => {
		await expect(runCf(["complete"], env)).resolves.toEqual({ exitCode: 1 });
		expect(JSON.parse(output.err)).toEqual({
			error: {
				kind: "command",
				message: expect.stringContaining(
					"Usage: cf complete <bash|zsh|fish|powershell>"
				),
			},
		});
		expect(output.out).toBe("");
	});

	it("keeps the completion usage hint for interactive humans", async () => {
		setStdinTTY(true);
		output.setStderrTTY(true);
		await expect(
			runCf(["complete"], {
				...env,
				AI_AGENT: undefined,
				CODEX_THREAD_ID: undefined,
			})
		).resolves.toEqual({ exitCode: 1 });
		expect(output.err).toBe(
			"Usage: cf complete <bash|zsh|fish|powershell>\n" +
				"       cf complete bash --install"
		);
		expect(output.out).toBe("");
	});

	it.each([
		{ args: ["schema"], message: "Usage: cf schema <command...>" },
		{ args: ["schema", "not-a-command"], message: "Use --list" },
		{
			args: ["schema", "dns", "records"],
			message: "cf schema dns records create",
		},
	])("preserves schema diagnostics for $args", async ({ args, message }) => {
		await expect(runCf(args, env)).resolves.toEqual({ exitCode: 1 });
		const record = vi.mocked(process.stderr.write).mock.lastCall?.[0];
		expect(JSON.parse(String(record))).toEqual({
			error: { kind: "command", message: expect.stringContaining(message) },
		});
	});

	it.each(["dev", "build"])(
		"reports missing project tooling for %s without a human error box",
		async (command) => {
			await expect(runCf([command], env)).resolves.toEqual({
				exitCode: 1,
			});
			const lines = output.err.trimEnd().split("\n");
			const record = lines.pop() ?? "";
			expect(lines.join("\n").trim()).toBe(
				command === "build" ? "├  Build" : ""
			);
			expect(JSON.parse(record)).toEqual({
				error: {
					kind: "command",
					message: expect.stringContaining(
						"No Cloudflare dev server is installed"
					),
				},
			});
		}
	);

	it.each([
		{ args: ["schema"], kind: "command" },
		{ args: ["--not-a-flag"], kind: "usage" },
	])(
		"writes $kind errors after unterminated cleanup output",
		async ({ args, kind }) => {
			vi.spyOn(local, "disposeLocalRuntime").mockImplementationOnce(
				async () => {
					await Promise.resolve();
					process.stderr.write("Runtime cleanup output without a newline");
				}
			);
			if (kind === "command") {
				await expect(runCf([...args, "--quiet"], env)).resolves.toEqual({
					exitCode: 1,
				});
			} else {
				await expect(runCf([...args, "--quiet"], env)).rejects.toThrow();
			}
			const stderr = vi
				.mocked(process.stderr.write)
				.mock.calls.map(([chunk]) => String(chunk))
				.join("");
			const lines = stderr.trimEnd().split("\n");
			expect(JSON.parse(lines.pop() ?? "")).toEqual({
				error: { kind, message: expect.any(String) },
			});
			expect(lines.at(-1)).toBe("Runtime cleanup output without a newline");
		}
	);

	it("preserves the original exit and JSON error when cleanup also fails", async () => {
		vi.spyOn(local, "disposeLocalRuntime").mockImplementationOnce(async () => {
			process.stderr.write("Runtime cleanup output without a newline");
			throw new Error("Runtime cleanup failed");
		});

		await expect(runCf(["schema", "--quiet"], env)).resolves.toEqual({
			exitCode: 1,
		});
		const lines = output.err.trimEnd().split("\n");
		expect(JSON.parse(lines.pop() ?? "")).toEqual({
			error: { kind: "command", message: expect.stringContaining("schema") },
		});
		expect(lines.at(-1)).toBe("Runtime cleanup output without a newline");
	});

	it("renders a cleanup failure after a successful command as a JSON error", async () => {
		const cleanupError = new Error("Runtime cleanup failed");
		vi.spyOn(local, "disposeLocalRuntime").mockRejectedValueOnce(cleanupError);
		server.use(
			http.get(namespaces, () =>
				HttpResponse.json({ success: true, result: [] })
			)
		);

		await expect(runCf([...list, "--quiet"], env)).rejects.toBe(cleanupError);
		expect(JSON.parse(output.err)).toEqual({
			error: { kind: "command", message: cleanupError.message },
		});
	});

	it("fails with a JSON error rather than prompting an agent for a required flag", async () => {
		setStdinTTY(true);
		output.setStderrTTY(true);
		await expect(
			runCf(["kv", "namespaces", "create", "--quiet"], {
				...env,
				AI_AGENT: "test-agent",
			})
		).rejects.toThrow("--title is required");
		expect(JSON.parse(output.err)).toEqual({
			error: {
				kind: "command",
				message: expect.stringContaining("--title is required"),
			},
		});
	});

	it.each([false, true])(
		"does not grant destructive confirmation (agent with TTY: %s)",
		async (agentWithTTY) => {
			setStdinTTY(agentWithTTY);
			output.setStderrTTY(agentWithTTY);
			await expect(
				runCf(["kv", "namespaces", "delete", "ns-1", "--quiet"], {
					...env,
					AI_AGENT: agentWithTTY ? "test-agent" : undefined,
				})
			).resolves.toEqual({ exitCode: 1 });
			expect(JSON.parse(output.err)).toEqual({
				error: {
					kind: "command",
					message: expect.stringContaining("pass --force"),
				},
			});
		}
	);

	it("leaves successful stdout unchanged", async () => {
		const result = [{ id: "ns-1", title: "prod" }];
		server.use(
			http.get(namespaces, () => HttpResponse.json({ success: true, result }))
		);
		await expect(runCf(list, env)).resolves.toEqual({
			exitCode: 0,
		});
		expect(JSON.parse(output.out)).toEqual(result);
		expect(output.err).toBe("");
	});

	it.skipIf(process.platform === "win32").each([
		{ args: list, signal: "SIGINT", exitCode: 130, agentWithTTY: false },
		{ args: list, signal: "SIGTERM", exitCode: 143, agentWithTTY: false },
		{ args: list, signal: "SIGINT", exitCode: 130, agentWithTTY: true },
		{
			args: ["auth", "whoami"],
			signal: "SIGINT",
			exitCode: 130,
			agentWithTTY: false,
		},
	] as const)(
		"writes a cancellation record when $signal interrupts $args (agent with TTY: $agentWithTTY)",
		async ({ args, signal, exitCode, agentWithTTY }) => {
			const origin = createServer();
			const request = new Promise<void>((resolve) => {
				origin.once("request", () => resolve());
			});
			await new Promise<void>((resolve, reject) => {
				origin.once("error", reject);
				origin.listen(0, "127.0.0.1", resolve);
			});
			try {
				const address = origin.address();
				if (!address || typeof address === "string") {
					throw new Error("Expected a TCP listener");
				}
				const loader = pathToFileURL(
					createRequire(import.meta.url).resolve("tsx")
				);
				const entry = new URL("../index.ts", import.meta.url);
				const child = spawn(
					process.execPath,
					[
						"--import",
						loader.href,
						"--input-type=module",
						"--eval",
						`import { CliExit, runMain } from ${JSON.stringify(entry.href)};
						if (${agentWithTTY}) {
							Object.defineProperty(process.stdin, "isTTY", { value: true });
							Object.defineProperty(process.stderr, "isTTY", { value: true });
						}
					try { await runMain(${JSON.stringify(args)}); }
					catch (error) { process.exit(error instanceof CliExit ? error.code : 1); }`,
					],
					{
						env: {
							...process.env,
							...env,
							...(agentWithTTY && {
								AI_AGENT: "test-agent",
								CI: "false",
								NO_COLOR: undefined,
								FORCE_COLOR: "1",
								CF_QUIET: undefined,
							}),
							CLOUDFLARE_API_BASE_URL: `http://127.0.0.1:${address.port}`,
						},
						stdio: ["pipe", "pipe", "pipe"],
						timeout: 8_000,
						killSignal: "SIGKILL",
					}
				);
				let stderr = "";
				child.stdout.resume();
				child.stderr.setEncoding("utf8").on("data", (chunk: string) => {
					stderr += chunk;
				});
				const completed = new Promise<number | null>((resolve, reject) => {
					child.once("error", reject);
					child.once("close", resolve);
				});
				try {
					await Promise.race([
						request,
						completed.then(() => {
							throw new Error(
								`cf exited before sending the request: ${stderr}`
							);
						}),
					]);
					expect(child.kill(signal)).toBe(true);
					expect(await completed).toBe(exitCode);
					expect(JSON.parse(stderr.trimEnd().split("\n").at(-1) ?? "")).toEqual(
						{
							error: { kind: "cancelled", message: "Command cancelled" },
						}
					);
				} finally {
					if (child.exitCode === null && child.signalCode === null) {
						child.kill("SIGKILL");
					}
				}
			} finally {
				origin.close();
				origin.closeAllConnections();
			}
		},
		10_000
	);
});
