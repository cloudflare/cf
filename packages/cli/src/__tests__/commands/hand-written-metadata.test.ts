import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { loadableRootCommands } from "../../commands/root-commands.js";
import type { CommandMeta } from "../../lib/metadata.js";

type HandWrittenCommandMeta = CommandMeta & {
	handWritten: {
		kind: "root" | "leafOverride" | "leaf" | "subgroup";
		overrides: boolean;
		dir: string;
		emitKey?: string;
		parent?: string;
	};
};

function readJson<T>(relative: string): T {
	return JSON.parse(readFileSync(join(__dirname, relative), "utf-8")) as T;
}

describe("hand-written command metadata", () => {
	const metadata = readJson<{
		commands: CommandMeta[];
		descriptions?: Record<string, string>;
	}>("../../commands/_generated/_meta/commands.json");

	const commands = new Map(
		metadata.commands.map((command) => [command.command, command])
	);

	it("includes root hand-written commands in commands.json", () => {
		expect([...commands.keys()]).toEqual(
			expect.arrayContaining([
				"cf auth activate",
				"cf auth create",
				"cf auth deactivate",
				"cf auth delete",
				"cf auth list",
				"cf auth login",
				"cf auth logout",
				"cf auth scopes",
				"cf auth whoami",
				"cf build",
				"cf cli search",
				"cf cli telemetry disable",
				"cf cli telemetry enable",
				"cf cli telemetry status",
				"cf complete",
				"cf deploy",
				"cf dev",
				"cf docs search",
				"cf init",
				"cf migrate",
				"cf previews deploy",
				"cf schema",
				"cf self-update",
				"cf tools",
			])
		);
	});

	it("keeps root hand-written commands free of API identity fields", () => {
		for (const commandName of [
			"cf auth login",
			"cf deploy",
			"cf dev",
			"cf docs search",
			"cf schema",
			"cf self-update",
			"cf tools",
		]) {
			const command = commands.get(commandName);
			expect(command).toBeDefined();
			expect(command).not.toHaveProperty("httpMethod");
			expect(command).not.toHaveProperty("apiPath");
			expect(command).not.toHaveProperty("operationId");
			expect(command).not.toHaveProperty("hasRequestBody");
		}
	});

	it("preserves hidden metadata for hidden root commands", () => {
		expect(commands.get("cf tools")?.hideCommand).toBe(true);
		expect(commands.get("cf cli telemetry status")?.hideCommand).not.toBe(true);
	});

	it.each(["login", "whoami", "self-upgrade", "update"])(
		"keeps the cf %s alias out of command metadata",
		(alias) => {
			expect(
				metadata.commands.some((command) => command.fullPath[0] === alias)
			).toBe(false);
		}
	);

	it("publishes whoami's contextual JSON option without a fixed default", () => {
		const option = commands
			.get("cf auth whoami")
			?.options.find((entry) => entry.name === "json");
		expect(option).toMatchObject({ type: "boolean", required: false });
		expect(option).not.toHaveProperty("default");
	});

	it("publishes the keyring login option without overriding saved preferences", () => {
		const option = commands
			.get("cf auth login")
			?.options?.find((entry) => entry.name === "use-keyring");

		expect(option).toMatchObject({
			type: "boolean",
			required: false,
		});
		expect(option).not.toHaveProperty("default");
	});

	it("includes descriptions for root hand-written command groups", () => {
		expect(metadata.descriptions?.auth).toBe(
			"Manage authentication and profiles"
		);
		expect(metadata.descriptions?.cli).toBe(
			"Discover commands and configure the cf CLI"
		);
	});

	it("exposes generated leaves when a hand-written command exposes the parent", () => {
		expect(metadata.descriptions?.access).toBe(
			"Access protected applications and services"
		);
		for (const command of commands.values()) {
			if (command.command.startsWith("cf access ")) {
				expect(command.hideCommand).not.toBe(true);
			}
		}
	});

	it("classifies deploy control flags as telemetry-safe", () => {
		const deploy = loadableRootCommands().find(
			(command) => command.command === "deploy [directory]"
		);

		expect(deploy?.telemetry).toMatchObject({
			classification: {
				safeFlags: expect.arrayContaining([
					"containers-rollout",
					"durable-objects-code-update-mode",
					"provision",
				]),
			},
		});
	});

	it("publishes the deploy force flag and its short alias", () => {
		expect(commands.get("cf deploy")?.options).toContainEqual({
			name: "force",
			alias: "f",
			type: "boolean",
			required: false,
			description:
				"Replace an active Worker traffic split without prompting and allow upload in CI despite conflicting remote Worker changes",
			default: false,
		});
	});

	it("publishes the version upload force flag and its short alias", () => {
		expect(commands.get("cf workers versions create")?.options).toContainEqual({
			name: "force",
			alias: "f",
			type: "boolean",
			required: false,
			description:
				"Allow upload in CI despite conflicting remote Worker changes",
			default: false,
		});
	});

	it("publishes Preview name as an optional flag", () => {
		const command = commands.get("cf previews deploy");
		expect(command?.usage).toBe("cf previews deploy [directory] [options]");
		expect(command?.arguments).toEqual([
			expect.objectContaining({
				name: "directory",
				position: 0,
				type: "string",
				required: false,
			}),
		]);
		expect(command?.options).toContainEqual({
			name: "preview-name",
			type: "string",
			required: false,
			description:
				"Preview name. Defaults to the current CI or Git branch; required if no branch is available.",
		});
	});

	it("publishes Preview prebuilt metadata", () => {
		expect(commands.get("cf previews deploy")?.options).toContainEqual({
			name: "prebuilt",
			type: "boolean",
			required: false,
			description:
				"Use existing Preview Build Output Specification files without building",
			default: false,
		});
	});

	it("publishes Preview secrets-file metadata", () => {
		expect(commands.get("cf previews deploy")?.options).toContainEqual({
			name: "secrets-file",
			type: "string",
			required: false,
			description: expect.stringMatching(
				/^Path to a file containing secrets to upload with the Preview deployment /
			),
		});
	});

	it("publishes Quick Tunnel email protection for completions and tools", () => {
		expect(commands.get("cf tunnels quick-start")?.options).toContainEqual(
			expect.objectContaining({
				name: "allowed-mail",
				type: "string",
				required: false,
				description: expect.stringContaining("cloudflared 2026.9.2 or later"),
			})
		);
	});

	it("publishes workers types config and output metadata", () => {
		const command = commands.get("cf workers types");
		expect(command?.usage).toBe(
			"cf workers types [--config <path>] [--output <path>] [--include-runtime <boolean>]"
		);
		expect(command?.options).toEqual(
			expect.arrayContaining([
				{
					name: "config",
					alias: "c",
					type: "string",
					required: false,
					description: "Path to the Cloudflare configuration file",
				},
				{
					name: "output",
					alias: "o",
					type: "string",
					required: false,
					description:
						"Output file path for generated types (default: .cloudflare/types/index.d.ts next to the config file)",
				},
			])
		);
	});

	it("does not publish global mode as a command-local option", () => {
		for (const command of commands.values()) {
			expect(command.options?.some((option) => option.name === "mode")).toBe(
				false
			);
		}
	});
});

describe("hand-written-only command metadata", () => {
	const allMetadata = readJson<{
		commands: CommandMeta[];
	}>("../../commands/_generated/_meta/commands.json");
	const metadata = readJson<{
		commands: HandWrittenCommandMeta[];
		descriptions?: Record<string, string>;
	}>("../../commands/_generated/_meta/hand-written-commands.json");

	const allCommands = new Map(
		allMetadata.commands.map((command) => [command.command, command])
	);
	const commands = new Map(
		metadata.commands.map((command) => [command.command, command])
	);

	it("contains only hand-written commands", () => {
		expect(commands.size).toBe(54);
		expect(commands.get("cf self-update")?.handWritten).toEqual({
			kind: "root",
			overrides: false,
			dir: "self-update",
		});
		expect(commands.has("cf pages deploy")).toBe(true);
		expect(commands.has("cf tunnels diag")).toBe(true);
		expect(commands.has("cf tunnels login")).toBe(true);
		expect(commands.has("cf tunnels ready")).toBe(true);
		expect(commands.has("cf tunnels tail")).toBe(true);
		expect(commands.has("cf access login")).toBe(true);
		expect(commands.has("cf access token")).toBe(true);
		expect(commands.has("cf access ssh-config")).toBe(true);
		expect(commands.has("cf access ssh-gen")).toBe(true);
		expect(commands.has("cf access tcp")).toBe(true);
		expect(commands.has("cf access curl")).toBe(true);
		expect([...commands.keys()]).toEqual(
			expect.arrayContaining([
				"cf auth login",
				"cf cli search",
				"cf cli telemetry disable",
				"cf cli telemetry enable",
				"cf cli telemetry status",
				"cf containers build",
				"cf containers images delete",
				"cf containers images list",
				"cf containers push",
				"cf deploy",
				"cf docs search",
				"cf init",
				"cf migrate",
				"cf d1 migrations create",
				"cf observability tail",
				"cf workers triggers deploy",
				"cf workers delete",
				"cf workers versions create",
				"cf workers check",
				"cf workers types",
				"cf ai run",
				"cf registrar registrations create",
			])
		);
		expect(commands.has("cf dns records create")).toBe(false);
	});

	it("marks the CLI telemetry path as hand-written", () => {
		expect(commands.get("cf cli telemetry status")?.handWritten).toEqual({
			kind: "root",
			overrides: false,
			dir: "cli",
		});
		expect(commands.has("cf telemetry status")).toBe(false);
	});

	it("matches commands.json metadata with only hand-written markers added", () => {
		for (const command of metadata.commands) {
			const allCommandMeta = allCommands.get(command.command);
			expect(allCommandMeta).toBeDefined();
			const { handWritten: _handWritten, ...stripped } = command;
			expect(stripped).toEqual(allCommandMeta);
		}
	});

	it("includes deploy Container rollout metadata", () => {
		expect(commands.get("cf deploy")?.options).toContainEqual({
			name: "containers-rollout",
			type: "string",
			required: false,
			description:
				"Rollout strategy for Container changes. Immediate rolls out to all instances in one step; none leaves deployed Containers unchanged.",
			enum: ["immediate", "gradual", "none"],
		});
	});

	it("matches deploy Durable Object code update flags to workers deployments create", () => {
		const flags = [
			"durable-objects-code-update-mode",
			"durable-objects-code-update-max-delay",
		];
		const optionsFor = (command: string) =>
			allCommands
				.get(command)
				?.options?.filter((option) => flags.includes(option.name));

		expect(optionsFor("cf deploy")).toHaveLength(flags.length);
		expect(optionsFor("cf deploy")).toEqual(
			optionsFor("cf workers deployments create")
		);
	});

	it("includes deploy provisioning metadata", () => {
		expect(commands.get("cf deploy")?.options).toContainEqual({
			name: "provision",
			type: "boolean",
			required: false,
			description:
				"Automatically provision resources for bindings that need them",
			default: true,
		});
	});

	it("marks leaf overrides as generated command overrides", () => {
		expect(commands.get("cf ai run")?.handWritten).toEqual({
			kind: "leafOverride",
			overrides: true,
			dir: "ai/run",
			emitKey: "ai/run",
		});
	});

	it("preserves spec-derived API identity for leaf overrides", () => {
		expect(commands.get("cf ai run")?.operationId).toBe("ai.run");
		expect(commands.get("cf registrar registrations create")?.operationId).toBe(
			"registrar.registrations.create"
		);
	});

	it("overrides Worker deletion without losing its spec-derived API identity", () => {
		const command = commands.get("cf workers delete");
		expect(command).toMatchObject({
			operationId: "workers.delete",
			httpMethod: "DELETE",
			apiPath: "/accounts/{account_id}/workers/workers/{worker_id}",
			handWritten: {
				kind: "leafOverride",
				overrides: true,
				dir: "workers/delete",
				emitKey: "workers/delete",
			},
		});
		expect(command?.options).toEqual(
			expect.arrayContaining([
				expect.objectContaining({
					name: "delete-containers",
					type: "boolean",
					default: false,
				}),
			])
		);
	});

	it("marks root, leaf, and subgroup commands without override status", () => {
		expect(commands.get("cf auth login")?.handWritten).toEqual({
			kind: "root",
			overrides: false,
			dir: "auth",
		});
		expect(commands.get("cf previews deploy")?.handWritten).toEqual({
			kind: "leaf",
			overrides: false,
			dir: "previews/deploy",
			parent: "previews",
		});
		expect(commands.get("cf d1 migrations create")?.handWritten).toEqual({
			kind: "subgroup",
			overrides: false,
			dir: "d1/migrations",
			parent: "d1",
		});
		expect(commands.get("cf workers check")?.handWritten).toEqual({
			kind: "leaf",
			overrides: false,
			dir: "workers/check",
			parent: "workers",
		});
		expect(commands.get("cf workers versions create")?.handWritten).toEqual({
			kind: "leaf",
			overrides: false,
			dir: "workers/versions/create",
			parent: "workers/versions",
		});
		expect(commands.get("cf tunnels quick-start")?.handWritten).toEqual({
			kind: "leaf",
			overrides: false,
			dir: "tunnels/quick-start",
			parent: "tunnels",
		});
		expect(commands.get("cf tunnels login")?.handWritten).toEqual({
			kind: "leaf",
			overrides: false,
			dir: "tunnels/login",
			parent: "tunnels",
		});
		expect(commands.get("cf tunnels run")?.handWritten).toEqual({
			kind: "leaf",
			overrides: false,
			dir: "tunnels/run",
			parent: "tunnels",
		});
		expect(commands.get("cf workers types")?.handWritten).toEqual({
			kind: "leaf",
			overrides: false,
			dir: "workers/types",
			parent: "workers",
		});
	});

	it("keeps non-API hand-written commands free of API identity fields", () => {
		for (const commandName of [
			"cf migrate",
			"cf workers check",
			"cf workers types",
			"cf workers versions create",
			"cf tunnels login",
			"cf tunnels quick-start",
			"cf tunnels run",
		]) {
			const command = commands.get(commandName);
			expect(command).not.toHaveProperty("httpMethod");
			expect(command).not.toHaveProperty("apiPath");
			expect(command).not.toHaveProperty("operationId");
			expect(command).not.toHaveProperty("hasRequestBody");
		}
	});

	it("describes the quick tunnel interface", () => {
		const quickStart = commands.get("cf tunnels quick-start");

		expect(quickStart?.arguments).toEqual([
			{
				name: "url",
				position: 0,
				type: "string",
				required: true,
				description: expect.any(String),
			},
		]);
		expect(quickStart?.options).toContainEqual({
			name: "log-level",
			type: "string",
			required: false,
			default: "info",
			description: "cloudflared log level",
			enum: [
				"trace",
				"debug",
				"info",
				"warn",
				"error",
				"fatal",
				"panic",
				"disabled",
			],
		});
	});
});
