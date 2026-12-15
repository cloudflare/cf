/**
 * Discovery for `cf dev`.
 *
 * cf reads the project's `package.json` and returns every declared
 * impl. The caller (`commands/dev/index.ts`) enforces the
 * "exactly one impl per project" rule.
 *
 * Discovery is read-only and synchronous; no file mutations, no network.
 * If the manifest declares an impl but the binary can't be resolved on
 * disk, the result carries a `binary: null` so the caller can surface a
 * "declared but not installed" error with the impl's `installCommands`.
 */
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { findKnownImpl, type KnownImpl } from "./known-impls.js";

/**
 * The result of discovering a single declared impl.
 *
 * `declared` is always true for entries returned from `discoverImpls`.
 * `binary` is the resolved path to the impl's executable, or null if
 * the impl is declared in the manifest but not installed (e.g.
 * `package.json` mentions `wrangler` but
 * `node_modules/` is missing).
 */
export interface DiscoveredImpl {
	impl: KnownImpl;
	binary: string | null;
	/** True when the declared package itself is installed/resolved. */
	installed?: boolean;
	/** Installed npm package version, when readable from package.json. */
	installedVersion?: string;
	/** Path to the manifest that declared the impl (relative or absolute). */
	manifestPath: string;
	/**
	 * True when Yarn's Plug'n'Play linker manages the project but this cf
	 * process has no Yarn runtime, so the packages it installed are unreachable.
	 */
	needsPnpRuntime?: boolean;
}

/**
 * Read the manifest in `cwd` and return every declared known impl.
 *
 * Multiple results is not an error here — the caller decides whether
 * to surface "multiple impls configured" or to pick one when the user
 * has been explicit (none of which exists today; for v1 we always hard
 * error on >1).
 *
 * `nodeModulesPaths` lists the directories searched for installed
 * packages, nearest first. Callers pass autoconfig's list, which runs
 * from the project through its validated workspace root. Without it only
 * `cwd`'s own `node_modules` is searched, so a parent installation outside
 * any workspace is ignored. A Yarn PnP project has no `node_modules` to
 * search, so under Yarn's runtime the package is resolved through Node instead.
 */
export function discoverImpls(
	cwd: string,
	nodeModulesPaths: readonly string[] = [join(cwd, "node_modules")]
): DiscoveredImpl[] {
	const results = discoverNpm(cwd, nodeModulesPaths);

	const primary = results.filter((result) => !result.impl.fallback);
	return primary.length > 0 ? primary : results;
}

// ---------------------------------------------------------------------------
// npm
// ---------------------------------------------------------------------------

interface PackageJsonShape {
	dependencies?: Record<string, unknown>;
	devDependencies?: Record<string, unknown>;
	peerDependencies?: Record<string, unknown>;
	optionalDependencies?: Record<string, unknown>;
}

/** Read declared npm dependencies independently of supported delegates. */
export function readDeclaredNpmDependencies(cwd: string): Set<string> {
	const manifestPath = join(cwd, "package.json");
	if (!existsSync(manifestPath)) {
		return new Set();
	}

	let parsed: PackageJsonShape;
	try {
		const raw = readFileSync(manifestPath, "utf-8");
		parsed = JSON.parse(raw) as PackageJsonShape;
	} catch {
		// Unreadable / malformed package.json → caller will hit autoconfig
		// or surface its own error. Discovery treats it as no-match.
		return new Set();
	}

	return collectDepNames(parsed);
}

function discoverNpm(
	cwd: string,
	nodeModulesPaths: readonly string[]
): DiscoveredImpl[] {
	const manifestPath = join(cwd, "package.json");
	const declared = readDeclaredNpmDependencies(cwd);
	const pnpProject = isPnpProject(cwd, nodeModulesPaths);
	const pnpRuntime = "pnp" in process.versions;
	const out: DiscoveredImpl[] = [];

	for (const name of declared) {
		const impl = findKnownImpl(name);
		if (!impl || impl.ecosystem !== "npm") {
			continue;
		}

		// Not require.resolve() for node_modules: it would walk past the
		// workspace root into unrelated parent installations.
		const pkgRoot = resolveNpmPackage(cwd, nodeModulesPaths, name, pnpProject);
		const binary = pkgRoot ? impl.binary({ cwd, pkgRoot }) : null;
		const installedVersion = pkgRoot
			? readInstalledNpmVersion(pkgRoot)
			: undefined;
		out.push({
			impl,
			binary,
			installed: Boolean(pkgRoot),
			installedVersion,
			manifestPath,
			needsPnpRuntime: pnpProject && !pnpRuntime && !pkgRoot,
		});
	}

	return out;
}

/**
 * Collect dependency names from a parsed package.json across the four
 * standard fields. Returns a Set so a package declared in multiple
 * sections is reported once.
 */
function collectDepNames(pkg: PackageJsonShape): Set<string> {
	const names = new Set<string>();
	for (const field of [
		"dependencies",
		"devDependencies",
		"peerDependencies",
		"optionalDependencies",
	] as const) {
		const section = pkg[field];
		if (section && typeof section === "object") {
			for (const name of Object.keys(section)) {
				names.add(name);
			}
		}
	}
	return names;
}

/**
 * Look up a package's installed root in the first of `nodeModulesPaths`
 * that contains it, so a project's own copy wins over one hoisted to its
 * workspace root. Returns undefined if none does (e.g. the user hasn't
 * run `npm install`), or if the package can't be resolved in a PnP project.
 */
function resolveNpmPackage(
	cwd: string,
	nodeModulesPaths: readonly string[],
	pkg: string,
	pnpProject: boolean
): string | undefined {
	for (const directory of nodeModulesPaths) {
		const pkgRoot = join(directory, pkg);
		if (existsSync(join(pkgRoot, "package.json"))) {
			return pkgRoot;
		}
	}
	return resolveWithPnp(cwd, pkg, pnpProject);
}

/**
 * Resolve a package through Node's own resolution when Yarn's Plug'n'Play
 * runtime is loaded for this project, as it is under `yarn cf`. A PnP project
 * has no `node_modules`: the runtime patches the resolver to reach its cache, so
 * Node is the only resolver that finds the package there. Every other case keeps
 * the `node_modules`-only search above: a runtime loaded for a different project
 * falls back to plain resolution, which would leave the workspace.
 */
function resolveWithPnp(
	cwd: string,
	pkg: string,
	pnpProject: boolean
): string | undefined {
	if (!pnpProject || !("pnp" in process.versions)) {
		return undefined;
	}
	try {
		return dirname(
			createRequire(join(cwd, "package.json")).resolve(`${pkg}/package.json`)
		);
	} catch {
		// Declared but not installed, so the caller surfaces its install hint.
		return undefined;
	}
}

/**
 * True when Yarn manages the project's packages with Plug'n'Play. A PnP project
 * ships `.pnp.cjs` at its root, which is the project or a workspace root above
 * it: the same bound the `node_modules` search keeps.
 */
function isPnpProject(
	cwd: string,
	nodeModulesPaths: readonly string[]
): boolean {
	const roots = [
		cwd,
		...nodeModulesPaths.map((directory) => dirname(directory)),
	];
	return roots.some((directory) => existsSync(join(directory, ".pnp.cjs")));
}

function readInstalledNpmVersion(pkgRoot: string): string | undefined {
	try {
		const parsed = JSON.parse(
			readFileSync(join(pkgRoot, "package.json"), "utf8")
		) as { version?: unknown };
		return typeof parsed.version === "string" ? parsed.version : undefined;
	} catch {
		return undefined;
	}
}
