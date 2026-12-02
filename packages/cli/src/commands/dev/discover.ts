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
import { join } from "node:path";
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
 * Read the manifest in `cwd` and return every declared known impl.
 *
 * Multiple results is not an error here — the caller decides whether
 * to surface "multiple impls configured" or to pick one when the user
 * has been explicit (none of which exists today; for v1 we always hard
 * error on >1).
 */
export function discoverImpls(cwd: string): DiscoveredImpl[] {
	const results = discoverNpm(cwd);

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

function discoverNpm(cwd: string): DiscoveredImpl[] {
	const manifestPath = join(cwd, "package.json");
	const declared = readDeclaredNpmDependencies(cwd);
	const out: DiscoveredImpl[] = [];

	for (const name of declared) {
		const impl = findKnownImpl(name);
		if (!impl || impl.ecosystem !== "npm") {
			continue;
		}

		// Resolve the package's installed root inside cwd's node_modules.
		// We deliberately do NOT use require.resolve(`${name}/package.json`)
		// because that walks up the directory tree and can pick up a
		// hoisted version from a workspace ancestor. cf must use the
		// package the user is actually working on (per AGENTS.md).
		const pkgRoot = resolveLocalNpmPackage(cwd, name);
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
 * Look up a package's installed root in cwd's local `node_modules`,
 * not walking up the directory tree. Returns null if not present
 * (e.g. user hasn't run `npm install`).
 *
 * Workspace caveat: in pnpm/npm workspaces the package may live in a
 * hoisted location two directories up. cf prefers the local one — if
 * it isn't installed locally that's a real "not installed" signal.
 */
function resolveLocalNpmPackage(cwd: string, pkg: string): string | undefined {
	const candidate = join(cwd, "node_modules", pkg, "package.json");
	if (existsSync(candidate)) {
		return join(cwd, "node_modules", pkg);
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
