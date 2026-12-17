/**
 * The registry of hand-written commands: every root command, and every
 * leaf, subgroup, and presentation override spliced into the generated
 * tree. Each entry with a `dir` has a `meta.ts` sidecar there, listed in
 * `hand-written-meta.ts`.
 *
 * The generator plugin bundles this module, and runs without Node, so it
 * must stay plain data and import nothing. What a root command needs at run
 * time, its loader and telemetry, is in `root-commands.ts`.
 */

/**
 * How a hand-written command handles --dry-run:
 *
 * - `preview`: after yargs validates arguments, print a generic command preview
 *   without argument values and exit before the handler runs. Only yargs
 *   argument validation runs; command-specific handler validation is skipped.
 * - `native`: run the command's handler, which must implement its own dry-run
 *   validation and preview instead of performing the requested operation.
 *
 * A group strategy applies to every executable descendant.
 */
export type HandWrittenDryRunStrategy = "preview" | "native";

const generatedRootAliases = [{ root: "ai-gateway", alias: "aig" }];

export function generatedRootAlias(name: string): string | undefined {
	return generatedRootAliases.find(({ root }) => root === name)?.alias;
}

export function canonicalCommandPath([root, ...rest]: string[]): string {
	const match = generatedRootAliases.find(({ alias }) => alias === root);
	return [match?.root ?? root, ...rest].join(" ");
}

export interface RootHandWrittenCommand {
	kind: "root";
	/** Every executable command must choose a {@link HandWrittenDryRunStrategy}. */
	dryRun: HandWrittenDryRunStrategy;
	command: string;
	describe: string | false;
	dir: string;
}

export interface LeafOverrideHandWrittenCommand {
	kind: "leafOverride";
	dryRun: "native";
	emitKey: string;
	dir: string;
}

export interface LeafHandWrittenCommand {
	kind: "leaf";
	dryRun: HandWrittenDryRunStrategy;
	/** Slash-separated parent path within the generated command tree. */
	parent: string;
	name: string;
	dir: string;
}

export interface ParentOverrideHandWrittenCommand {
	kind: "parentOverride";
	parent: string;
	describe: string;
	expose: boolean;
	/** Create the root for local leaves when OpenAPI does not provide it yet. */
	createIfMissing?: boolean;
}

export interface SubGroupHandWrittenCommand {
	kind: "subgroup";
	dryRun: HandWrittenDryRunStrategy;
	parent: string;
	name: string;
	dir: string;
	describe: string;
}

export type HandWrittenCommand =
	| RootHandWrittenCommand
	| LeafOverrideHandWrittenCommand
	| LeafHandWrittenCommand
	| ParentOverrideHandWrittenCommand
	| SubGroupHandWrittenCommand;

// `as const` keeps the directories literal, so `root-commands.ts` and
// `hand-written-meta.ts` can require an entry for exactly these commands.
const registry = [
	{
		kind: "root",
		dryRun: "preview",
		command: "auth",
		describe: "Manage authentication and profiles",
		dir: "auth",
	},
	{
		kind: "root",
		dryRun: "preview",
		command: "login",
		describe: false,
		dir: "login",
	},
	{
		kind: "root",
		dryRun: "preview",
		command: "whoami",
		describe: false,
		dir: "whoami",
	},
	{
		kind: "root",
		dryRun: "preview",
		command: "build",
		describe: "Build a project for Cloudflare",
		dir: "build",
	},
	{
		kind: "root",
		dryRun: "preview",
		command: "complete [shell]",
		describe: "Generate and handle shell completions",
		dir: "completions",
	},
	{
		kind: "root",
		dryRun: "native",
		command: "deploy [directory]",
		describe:
			"Deploy a Worker, static site, or full-stack application to Cloudflare",
		dir: "deploy",
	},
	{
		kind: "root",
		dryRun: "preview",
		command: "dev [implArgs..]",
		describe: "Run the project's Cloudflare dev server",
		dir: "dev",
	},
	{
		kind: "root",
		dryRun: "preview",
		command: "docs",
		describe: "Search live Cloudflare documentation",
		dir: "docs",
	},
	{
		kind: "root",
		dryRun: "preview",
		command: "init [directory]",
		describe: "Create a new Cloudflare project or set up an existing one",
		dir: "init",
	},
	{
		kind: "root",
		dryRun: "native",
		command: "migrate",
		describe: "Migrate a Wrangler project to cf",
		dir: "migrate",
	},
	{
		kind: "root",
		dryRun: "native",
		command: "self-update [target]",
		describe: "Update the current installation of cf",
		dir: "self-update",
	},
	{
		kind: "root",
		dryRun: "native",
		command: "self-upgrade [target]",
		describe: false,
		dir: "self-upgrade",
	},
	{
		kind: "root",
		dryRun: "native",
		command: "update [target]",
		describe: false,
		dir: "update",
	},
	{
		kind: "root",
		dryRun: "preview",
		command: "cli",
		describe: "Discover commands and configure the cf CLI",
		dir: "cli",
	},
	{
		kind: "leaf",
		dryRun: "preview",
		parent: "previews",
		name: "deploy",
		dir: "previews/deploy",
	},
	{
		kind: "parentOverride",
		parent: "previews",
		describe: "Manage Worker Previews",
		expose: true,
		createIfMissing: true,
	},
	{
		kind: "root",
		dryRun: "preview",
		command: "schema [command..]",
		describe: "Show API schema details for a command",
		dir: "schema",
	},
	{
		kind: "root",
		dryRun: "preview",
		command: "tools",
		describe: false,
		dir: "tools",
	},
	{
		kind: "leafOverride",
		dryRun: "native",
		emitKey: "ai/run",
		dir: "ai/run",
	},
	{
		kind: "leafOverride",
		dryRun: "native",
		emitKey: "registrar/registrations/create",
		dir: "registrar/registrations/create",
	},
	{
		kind: "leafOverride",
		dryRun: "native",
		emitKey: "workers/delete",
		dir: "workers/delete",
	},
	{
		kind: "leaf",
		dryRun: "native",
		parent: "workers/versions",
		name: "create",
		dir: "workers/versions/create",
	},
	{
		kind: "leaf",
		dryRun: "preview",
		parent: "containers",
		name: "build",
		dir: "containers/build",
	},
	{
		kind: "leaf",
		dryRun: "preview",
		parent: "containers",
		name: "push",
		dir: "containers/push",
	},
	{
		kind: "leaf",
		dryRun: "preview",
		parent: "containers/images",
		name: "list",
		dir: "containers/images/list",
	},
	{
		kind: "leaf",
		dryRun: "preview",
		parent: "containers/images",
		name: "delete",
		dir: "containers/images/delete",
	},
	{
		kind: "leaf",
		dryRun: "preview",
		parent: "containers",
		name: "ssh",
		dir: "containers/ssh",
	},
	{
		kind: "leaf",
		dryRun: "native",
		parent: "observability",
		name: "tail",
		dir: "observability/tail",
	},
	{
		kind: "leaf",
		dryRun: "native",
		parent: "durable-objects",
		name: "export",
		dir: "durable-objects/export",
	},
	{
		kind: "leaf",
		dryRun: "preview",
		parent: "pages",
		name: "deploy",
		dir: "pages/deploy",
	},
	{
		kind: "leaf",
		dryRun: "preview",
		parent: "workers",
		name: "check",
		dir: "workers/check",
	},
	{
		kind: "leaf",
		dryRun: "preview",
		parent: "workers",
		name: "types",
		dir: "workers/types",
	},
	{
		kind: "parentOverride",
		parent: "access",
		describe: "Access protected applications and services",
		expose: true,
	},
	{
		kind: "leaf",
		dryRun: "preview",
		parent: "access",
		name: "login",
		dir: "access/login",
	},
	{
		kind: "leaf",
		dryRun: "preview",
		parent: "access",
		name: "token",
		dir: "access/token",
	},
	{
		kind: "leaf",
		dryRun: "preview",
		parent: "access",
		name: "ssh-config",
		dir: "access/ssh-config",
	},
	{
		kind: "leaf",
		dryRun: "preview",
		parent: "access",
		name: "ssh-gen",
		dir: "access/ssh-gen",
	},
	{
		kind: "leaf",
		dryRun: "preview",
		parent: "access",
		name: "tcp",
		dir: "access/tcp",
	},
	{
		kind: "leaf",
		dryRun: "preview",
		parent: "access",
		name: "curl",
		dir: "access/curl",
	},
	{
		kind: "leaf",
		dryRun: "preview",
		parent: "tunnels",
		name: "diag",
		dir: "tunnels/diag",
	},
	{
		kind: "leaf",
		dryRun: "preview",
		parent: "tunnels",
		name: "login",
		dir: "tunnels/login",
	},
	{
		kind: "leaf",
		dryRun: "preview",
		parent: "tunnels",
		name: "quick-start",
		dir: "tunnels/quick-start",
	},
	{
		kind: "leaf",
		dryRun: "preview",
		parent: "tunnels",
		name: "ready",
		dir: "tunnels/ready",
	},
	{
		kind: "leaf",
		dryRun: "preview",
		parent: "tunnels",
		name: "run",
		dir: "tunnels/run",
	},
	{
		kind: "leaf",
		dryRun: "preview",
		parent: "tunnels",
		name: "tail",
		dir: "tunnels/tail",
	},
	{
		kind: "subgroup",
		dryRun: "preview",
		parent: "d1",
		name: "migrations",
		dir: "d1/migrations",
		describe: "Create, list, and apply D1 database migrations",
	},
	{
		kind: "subgroup",
		dryRun: "native",
		parent: "workers",
		name: "triggers",
		dir: "workers/triggers",
		describe: "Manage triggers (Routes, Workflows, Cron triggers etc.)",
	},
] as const satisfies readonly HandWrittenCommand[];

/** The directory of each registered command of `kind`. */
export type HandWrittenDir<K extends HandWrittenCommand["kind"]> = Extract<
	(typeof registry)[number],
	{ kind: K; dir: string }
>["dir"];

/** The directory of each root command, which names it in `root-commands.ts`. */
export type RootCommandDir = HandWrittenDir<"root">;

export const handWrittenCommands: readonly HandWrittenCommand[] = registry;

export function rootHandWrittenCommands(): readonly (RootHandWrittenCommand & {
	dir: RootCommandDir;
})[] {
	return handWrittenCommands.filter(
		(command): command is RootHandWrittenCommand & { dir: RootCommandDir } =>
			command.kind === "root"
	);
}

export function leafOverrideHandWrittenCommands(): readonly LeafOverrideHandWrittenCommand[] {
	return handWrittenCommands.filter(
		(command): command is LeafOverrideHandWrittenCommand =>
			command.kind === "leafOverride"
	);
}

export function leafHandWrittenCommands(): readonly LeafHandWrittenCommand[] {
	return handWrittenCommands.filter(
		(command): command is LeafHandWrittenCommand => command.kind === "leaf"
	);
}

export function parentOverrideHandWrittenCommands(): readonly ParentOverrideHandWrittenCommand[] {
	return handWrittenCommands.filter(
		(command): command is ParentOverrideHandWrittenCommand =>
			command.kind === "parentOverride"
	);
}

export function subGroupHandWrittenCommands(): readonly SubGroupHandWrittenCommand[] {
	return handWrittenCommands.filter(
		(command): command is SubGroupHandWrittenCommand =>
			command.kind === "subgroup"
	);
}

export function rootCommandName(command: RootHandWrittenCommand): string {
	return command.command.split(/\s+/)[0] ?? command.command;
}
