/**
 * Discovery for `cf dev`.
 *
 * cf reads the project's `package.json`, or the enclosing package's when the
 * project has none, and returns every declared impl. The caller
 * (`commands/dev/index.ts`) enforces the "exactly one impl per project" rule.
 *
 * Discovery is read-only and synchronous; no file mutations, no network.
 * If the manifest declares an impl but the binary can't be resolved on
 * disk, the result carries a `binary: null` so the caller can surface a
 * "declared but not installed" error with the impl's `installCommands`.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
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
}

/**
 * Read the enclosing package's manifest and return every declared known impl.
 *
 * Multiple results is not an error here — the caller decides whether
 * to surface "multiple impls configured" or to pick one when the user
 * has been explicit (none of which exists today; for v1 we always hard
 * error on >1).
 *
 * `nodeModulesPaths` lists the directories searched for installed
 * packages, nearest first. Callers pass autoconfig's list, which runs
 * from the project through its validated workspace root. Without it only
 * `cwd`'s own `node_modules` is searched. When the manifest is in an ancestor
 * of `cwd`, the `node_modules` directories up to it are searched too. Other
 * parent installations outside any workspace are ignored.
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
	const directories = directoriesToPackage(cwd);
	const packageDirectory = directories.at(-1) ?? cwd;
	const manifestPath = join(packageDirectory, "package.json");
	const declared = readDeclaredNpmDependencies(packageDirectory);
	const searchPaths = new Set([
		...directories.map((directory) => join(directory, "node_modules")),
		...nodeModulesPaths,
	]);
	const out: DiscoveredImpl[] = [];

	for (const name of declared) {
		const impl = findKnownImpl(name);
		if (!impl || impl.ecosystem !== "npm") {
			continue;
		}

		// Not require.resolve(): it would walk past the workspace root into
		// unrelated parent installations.
		const pkgRoot = resolveNpmPackage(searchPaths, name);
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
		});
	}

	return out;
}

/**
 * The directories from `cwd` up to its enclosing package, the nearest one with
 * a `package.json`. The search stops at the repository root so that another
 * project's manifest is not picked up. Only `cwd` is returned if none is found.
 */
function directoriesToPackage(cwd: string): string[] {
	const directories: string[] = [];
	let directory = resolve(cwd);
	while (true) {
		directories.push(directory);
		if (existsSync(join(directory, "package.json"))) {
			return directories;
		}
		if (
			existsSync(join(directory, ".git")) ||
			dirname(directory) === directory
		) {
			return [resolve(cwd)];
		}
		directory = dirname(directory);
	}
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
 * run `npm install`).
 */
function resolveNpmPackage(
	nodeModulesPaths: Iterable<string>,
	pkg: string
): string | undefined {
	for (const directory of nodeModulesPaths) {
		const pkgRoot = join(directory, pkg);
		if (existsSync(join(pkgRoot, "package.json"))) {
			return pkgRoot;
		}
	}
	return undefined;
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
