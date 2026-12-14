import { spawn } from "node:child_process";
import { constants as fsConstants } from "node:fs";
import { access, readFile, realpath } from "node:fs/promises";
import { createRequire } from "node:module";
import { constants, tmpdir } from "node:os";
import { basename, dirname, isAbsolute, join } from "node:path";
import { detect } from "package-manager-detector/detect";
import { eq, lt, satisfies, valid, validRange } from "semver";
import { normalizeSpawnCommand, x } from "tinyexec";
import { CliExit } from "../../lib/cli-exit.js";
import { resolveNpmLauncher } from "../../lib/npm-launcher.js";
import { createChildProcessController } from "../../lib/process.js";
import { log } from "../../lib/ui/log.js";

const GLOBAL_PROBES = {
	npm: ["root", "--global"],
	pnpm: ["list", "--global", "--parseable", "--depth=0", "cf"],
	yarn: ["global", "dir"],
	bun: ["pm", "ls", "--global"],
	vp: ["list", "--global", "--json"],
};

type Manager = keyof typeof GLOBAL_PROBES;
type Dependency = "optionalDependencies" | "dependencies" | "devDependencies";
type Manifest = Partial<Record<Dependency, Record<string, string>>> | null;
type LocalInstall = { cwd: string; dependency: Dependency; spec: string };
type UpdatePlan = {
	scope: "local" | "global";
	cwd: string;
	command: [Manager, ...string[]];
	npmManifest?: string;
	// Set when the target release is already installed.
	installedVersion?: string;
};

export function isReleaseTag(target: string): boolean {
	return (
		/^[a-zA-Z][a-zA-Z0-9._-]*$/.test(target) && validRange(target) === null
	);
}

async function canonicalPath(path: string): Promise<string | undefined> {
	return realpath(path).catch(() => undefined);
}

function parseManifest(path: string, text: string): Manifest {
	try {
		return JSON.parse(text) as Manifest;
	} catch {
		throw new Error(
			`cf self-update could not parse ${path} as JSON. Fix the file or update cf manually.`
		);
	}
}

async function findLocalInstall(
	cwd: string,
	installedManifest: string
): Promise<LocalInstall | undefined> {
	for (let directory = cwd; ; directory = dirname(directory)) {
		const projectManifest = join(directory, "package.json");
		let resolved: string;
		try {
			resolved = createRequire(projectManifest).resolve("cf/package.json");
		} catch (error) {
			if (
				error instanceof Error &&
				"code" in error &&
				error.code === "ERR_INVALID_PACKAGE_CONFIG"
			) {
				throw new Error(
					`cf self-update could not resolve the local installation: ${error.message} Fix the file or update cf manually.`,
					{ cause: error }
				);
			}
			return undefined;
		}
		if ((await canonicalPath(resolved)) !== installedManifest) {
			return undefined;
		}
		const text = await readFile(projectManifest, "utf8").catch(
			(error: unknown) => {
				if (
					error instanceof Error &&
					"code" in error &&
					error.code === "ENOENT"
				) {
					return undefined;
				}
				throw error;
			}
		);
		if (text !== undefined) {
			const manifest = parseManifest(projectManifest, text);
			for (const dependency of [
				"optionalDependencies",
				"dependencies",
				"devDependencies",
			] as const) {
				const spec = manifest?.[dependency]?.cf;
				if (typeof spec === "string") {
					return { cwd: directory, dependency, spec };
				}
			}
		}
		if (dirname(directory) === directory) {
			return undefined;
		}
	}
}

// Vite+ installs each global package into its own npm prefix under a data
// directory it does not print, so match the running manifest's path against
// the install IDs `vp list` reports instead of building candidate paths.
// Prefixes are packages/cf/<id>, or packages/cf#<id> and packages/cf for
// installs made by older vp versions.
function ownedByVp(stdout: string, installedManifest: string): boolean {
	let packages: unknown;
	try {
		packages = JSON.parse(stdout);
	} catch {
		return false;
	}
	if (!Array.isArray(packages)) {
		return false;
	}
	const segments = installedManifest.split(/[\\/]/);
	const tail = segments.splice(-3);
	if (tail.join("/") !== "node_modules/cf/package.json") {
		return false;
	}
	if (segments.at(-1) === "lib") {
		segments.pop();
	}
	const prefix = segments.join("/");
	return packages.some((entry: unknown) => {
		if (typeof entry !== "object" || entry === null) {
			return false;
		}
		const { name, installId = "" } = entry as Record<string, unknown>;
		if (name !== "cf" || typeof installId !== "string") {
			return false;
		}
		const expected =
			installId === ""
				? "/packages/cf"
				: installId.startsWith("#")
					? `/packages/cf${installId}`
					: `/packages/cf/${installId}`;
		return prefix.endsWith(expected);
	});
}

function globalManifests(manager: Manager, stdout: string): string[] {
	return stdout.split(/\r?\n/).flatMap((line) => {
		const text = line.trim();
		const directory =
			manager === "bun" ? /^(.+) node_modules \(.*\)$/.exec(text)?.[1] : text;
		if (!directory || !isAbsolute(directory)) {
			return [];
		}
		if (manager === "pnpm") {
			return basename(directory) === "cf"
				? [join(directory, "package.json")]
				: [];
		}
		return [
			manager === "npm"
				? join(directory, "cf", "package.json")
				: join(directory, "node_modules", "cf", "package.json"),
		];
	});
}

async function findGlobalManifest(
	manager: Manager,
	cwd: string,
	installedManifest: string
): Promise<string | undefined> {
	try {
		const result = await x(manager, GLOBAL_PROBES[manager], {
			timeout: 5_000,
			nodePath: false,
			nodeOptions: {
				cwd,
				env: {
					...process.env,
					COREPACK_DEFAULT_TO_LATEST: "0",
					COREPACK_ENABLE_NETWORK: "0",
				},
				stdio: ["ignore", "pipe", "pipe"],
			},
		});
		if (result.exitCode !== 0) {
			return undefined;
		}
		if (manager === "vp") {
			return ownedByVp(result.stdout, installedManifest)
				? installedManifest
				: undefined;
		}
		const manifests = globalManifests(manager, result.stdout);
		const canonical = await Promise.all(manifests.map(canonicalPath));
		return manifests[canonical.indexOf(installedManifest)];
	} catch {
		return undefined;
	}
}

async function planGlobalPnpmUpdate(
	manifest: string,
	target: string
): Promise<UpdatePlan["command"]> {
	const groupManifest = join(
		dirname(dirname(dirname(manifest))),
		"package.json"
	);
	const text = await readFile(groupManifest, "utf8").catch(() => undefined);
	const group =
		text === undefined ? undefined : parseManifest(groupManifest, text);
	const packages = Object.keys(group?.dependencies ?? {});
	if (packages.length !== 1 || packages[0] !== "cf") {
		throw new Error(
			"Could not verify that cf has its own pnpm global install group. Update the group manually to avoid changing other packages."
		);
	}
	return target === "latest"
		? ["pnpm", "update", "--global", "--latest", "cf"]
		: ["pnpm", "add", "--global", `cf@${target}`];
}

type Release = { version: string; node?: string };

async function probeJson(
	command: [string, ...string[]],
	cwd: string,
	timeout = 5_000
): Promise<unknown> {
	try {
		const [file, ...args] = resolveNpmLauncher(command, cwd);
		const result = await x(file, args, {
			timeout,
			nodePath: false,
			nodeOptions: { cwd, stdio: ["ignore", "pipe", "pipe"] },
		});
		return result.exitCode === 0 ? JSON.parse(result.stdout) : undefined;
	} catch {
		return undefined;
	}
}

async function resolveRelease(
	target: string,
	cwd: string
): Promise<Release | undefined> {
	const data = await probeJson(
		[
			"npm",
			"view",
			`cf@${target}`,
			"version",
			"engines",
			"--json",
			"--global",
			"--prefer-online",
		],
		cwd,
		// The update depends on this lookup, so allow for a slow registry.
		30_000
	);
	const { version, engines } = (
		typeof data === "string" ? { version: data } : (data ?? {})
	) as { version?: unknown; engines?: { node?: unknown } };
	if (typeof version !== "string" || valid(version) !== version) {
		return undefined;
	}
	const node = engines?.node;
	return { version, node: typeof node === "string" ? node : undefined };
}

// The Node.js version Vite+ installs global packages with. It can differ
// from the one running cf, which Vite+ recorded when cf was installed.
async function vpNodeVersion(cwd: string): Promise<string | undefined> {
	const data = await probeJson(["vp", "env", "current", "node", "--json"], cwd);
	const version = (data as { node?: { version?: unknown } } | undefined)?.node
		?.version;
	return typeof version === "string" && valid(version) !== null
		? version
		: undefined;
}

async function installedVersion(manifest: string): Promise<string | undefined> {
	try {
		const { version } = JSON.parse(await readFile(manifest, "utf8")) as {
			version?: unknown;
		};
		return typeof version === "string" && valid(version) !== null
			? version
			: undefined;
	} catch {
		return undefined;
	}
}

// `vp update --global --latest cf` picks the newest release whose
// `engines.node` fits the Node.js it installs with, so it can silently
// install an older cf. Resolve a release tag here instead: refuse a release
// that is older than the running cf or does not support that Node.js, then
// install the tag with that Node.js. `vp add` installs a tag as published
// and, like `--latest`, clears any version pinned at install time.
async function planGlobalVpUpdate(
	target: string,
	cwd: string,
	manifest: string
): Promise<Pick<UpdatePlan, "command" | "installedVersion">> {
	if (valid(target)) {
		return { command: ["vp", "add", "--global", `cf@${target}`] };
	}
	const release = await resolveRelease(target, cwd);
	if (!release) {
		throw new Error(
			`Could not look up cf@${target} in the npm registry to check that it supports your Node.js version. Check that npm view cf@${target} works, then try again.`
		);
	}
	const command: UpdatePlan["command"] = ["vp", "add", "--global"];
	const current = await installedVersion(manifest);
	if (current !== undefined && lt(release.version, current)) {
		throw new Error(
			`cf@${target} is ${release.version}, which is older than the installed cf ${current}. To install it anyway, run cf self-update ${release.version}.`
		);
	}
	if (current !== undefined && eq(release.version, current)) {
		return {
			command: [...command, `cf@${target}`],
			installedVersion: current,
		};
	}
	const node = (await vpNodeVersion(cwd)) ?? process.versions.node;
	if (
		release.node !== undefined &&
		validRange(release.node) !== null &&
		!satisfies(node, release.node)
	) {
		throw new Error(
			`cf ${release.version} requires Node.js ${release.node}, but Vite+ would install it with Node.js ${node}. Switch Vite+ to a supported Node.js version, for example with vp env default, then run cf self-update again.`
		);
	}
	return { command: [...command, "--node", node, `cf@${target}`] };
}

export async function planUpdate(
	cwd: string,
	runningManifest: string,
	target: string
): Promise<UpdatePlan> {
	const installedManifest = await canonicalPath(runningManifest);
	if (!installedManifest) {
		throw new Error("Could not locate the running cf installation.");
	}
	const pkg = `cf@${target}`;
	const local = await findLocalInstall(cwd, installedManifest);
	if (local) {
		if (!validRange(local.spec) && !isReleaseTag(local.spec)) {
			throw new Error(
				`This project uses a non-registry cf dependency. Update it manually in ${local.cwd}.`
			);
		}
		const detected = await detect({
			cwd: local.cwd,
			strategies: [
				"install-metadata",
				"lockfile",
				"packageManager-field",
				"devEngines-field",
			],
		});
		const manager = detected?.name ?? "npm";
		const flags: string[] = {
			dependencies: [],
			devDependencies: [manager === "npm" ? "--save-dev" : "--dev"],
			optionalDependencies: [
				manager === "npm" ? "--save-optional" : "--optional",
			],
		}[local.dependency];
		const saveExact = valid(local.spec) !== null || valid(target) !== null;
		let command: UpdatePlan["command"];
		switch (manager) {
			case "npm":
				if (saveExact) {
					flags.push("--save-exact");
				}
				command = [manager, "install", pkg, ...flags];
				break;
			case "pnpm":
				if (detected?.agent === "pnpm-rush") {
					throw new Error(
						"Update this project's cf dependency manually with Rush."
					);
				}
				command = [manager, "update", pkg];
				break;
			case "bun":
			case "yarn":
				if (saveExact) {
					flags.push("--exact");
				}
				command = [manager, "add", pkg, ...flags];
				if (detected?.agent === "yarn") {
					command.push("--ignore-workspace-root-check");
				}
				break;
			default:
				throw new Error(
					`Update this project's cf dependency manually with ${manager}.`
				);
		}
		return { scope: "local", cwd: local.cwd, command };
	}

	const globalCwd = tmpdir();
	const matches = await Promise.all(
		(Object.keys(GLOBAL_PROBES) as Manager[]).map(async (manager) => ({
			manager,
			manifest: await findGlobalManifest(manager, globalCwd, installedManifest),
		}))
	);
	const owners = matches.filter(({ manifest }) => manifest !== undefined);
	const owner = owners[0];
	if (!owner?.manifest || owners.length !== 1) {
		throw new Error(
			owners.length === 0
				? "Could not identify the package manager for this cf installation. Update it manually with the package manager that installed it."
				: "More than one package manager owns this cf installation. Update it manually."
		);
	}
	const commands: Record<
		Exclude<Manager, "pnpm" | "vp">,
		UpdatePlan["command"]
	> = {
		npm: ["npm", "install", "--global", pkg],
		yarn: ["yarn", "global", "add", pkg],
		bun: ["bun", "add", "--global", pkg],
	};
	if (owner.manager === "vp") {
		return {
			scope: "global",
			cwd: globalCwd,
			...(await planGlobalVpUpdate(target, globalCwd, owner.manifest)),
		};
	}
	const command =
		owner.manager === "pnpm"
			? await planGlobalPnpmUpdate(owner.manifest, target)
			: commands[owner.manager];
	return {
		scope: "global",
		cwd: globalCwd,
		command,
		npmManifest: owner.manager === "npm" ? owner.manifest : undefined,
	};
}

export async function currentNpmVersion(
	{ cwd, npmManifest }: UpdatePlan,
	target: string
): Promise<string | undefined> {
	if (!npmManifest) {
		return undefined;
	}
	try {
		const { version } = JSON.parse(await readFile(npmManifest, "utf8")) as {
			version?: string;
		};
		if (typeof version !== "string" || valid(version) !== version) {
			return undefined;
		}
		const entrypoint = join(dirname(npmManifest), "bin", "cf");
		const modules = dirname(dirname(npmManifest));
		const bin =
			process.platform === "win32"
				? dirname(modules)
				: join(modules, "../../bin");
		await access(
			entrypoint,
			process.platform === "win32" ? fsConstants.R_OK : fsConstants.X_OK
		);
		const targetPath = await realpath(entrypoint);
		for (const alias of ["cf", "cloudflare"]) {
			if (process.platform === "win32") {
				for (const extension of ["", ".cmd", ".ps1"]) {
					const shim = await readFile(
						join(bin, `${alias}${extension}`),
						"utf8"
					);
					if (!shim.replaceAll("\\", "/").includes("/node_modules/cf/bin/cf")) {
						return undefined;
					}
				}
			} else if ((await realpath(join(bin, alias))) !== targetPath) {
				return undefined;
			}
		}
		if (valid(target)) {
			return target === version ? version : undefined;
		}
		const [file, ...args] = resolveNpmLauncher(
			[
				"npm",
				"view",
				`cf@${target}`,
				"version",
				"--json",
				"--global",
				"--prefer-online",
			],
			cwd
		);
		const result = await x(file, args, {
			timeout: 5_000,
			nodePath: false,
			nodeOptions: { cwd, stdio: ["ignore", "pipe", "pipe"] },
		});
		return result.exitCode === 0 && JSON.parse(result.stdout) === version
			? version
			: undefined;
	} catch {
		return undefined;
	}
}

export async function runUpdate({
	command,
	cwd,
	scope,
}: UpdatePlan): Promise<void> {
	const [file, ...args] = resolveNpmLauncher(command, cwd);
	const isPosix = process.platform !== "win32";
	const launch = normalizeSpawnCommand(file, args, {
		cwd,
		// Isolate the package manager in its own session on POSIX so terminal
		// SIGINT and SIGHUP do not hit it alongside cf's signal handling.
		detached: isPosix,
		// Detached POSIX children cannot read the controlling terminal without
		// stopping on SIGTTIN; Windows keeps inherited stdin for console Ctrl+C.
		stdio: [isPosix ? "ignore" : "inherit", process.stderr, "inherit"],
		windowsHide: true,
	});
	log.info(`Updating the ${scope} installation of cf with ${command[0]}.`);
	const child = spawn(launch.command, launch.args, launch.options);
	const controller = createChildProcessController(child, {
		forwardSignals: true,
		processGroup: isPosix,
		// Never SIGKILL a package manager mid-install or mid-rollback.
		forceKillAfterMs: null,
		forceKillOnRepeat: false,
		onInterrupt: () =>
			log.warn(
				"Cancellation requested; waiting for the package manager to exit."
			),
	});
	const { code, signal } = await controller.exited.catch((error: unknown) => {
		throw new Error(`Could not run ${command[0]}. Check that it is on PATH.`, {
			cause: error,
		});
	});
	await controller.waitForShutdown();
	if (code !== 0) {
		const cancelled = signal === "SIGINT" || code === 130;
		log.warn(
			cancelled
				? `The update was interrupted. If cf is unavailable, reinstall manually${scope === "local" ? ` in ${cwd}` : ""}:`
				: `The update failed. ${isPosix ? "If the package manager needs interactive input, run it directly. " : ""}You can retry manually${scope === "local" ? ` in ${cwd}` : ""}:`,
			command.join(" ")
		);
		throw new CliExit(code ?? (signal ? 128 + constants.signals[signal] : 1), {
			signal: signal ?? undefined,
			cancelled,
		});
	}
}
