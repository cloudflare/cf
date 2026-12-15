import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";

// Compare the whole candidate to its base so VP can be anywhere in the batch.
// A first-release version reset or a changelog-only hotfix cleanup isn't a release.
export function includesVersionPackages(base, cwd = process.cwd()) {
	if (!/^[0-9a-f]{40}$/.test(base)) {
		throw new Error("Expected the merge group's base SHA");
	}
	const git = (...args) => execFileSync("git", args, { cwd, encoding: "utf8" });
	const version = (ref) =>
		JSON.parse(git("show", `${ref}:packages/cli/package.json`)).version;
	const next = version("HEAD");
	if (next === version(base)) {
		return false;
	}
	const diff = git(
		"diff",
		"--unified=0",
		base,
		"HEAD",
		"--",
		"packages/cli/CHANGELOG.md"
	);
	return diff.split(/\r?\n/).includes(`+## ${next}`);
}

// Changesets retains files already consumed during a prerelease.
export function pendingChangesets(files, pre) {
	const consumed = new Set(pre?.mode === "pre" ? pre.changesets : []);
	return files.filter(
		(file) =>
			!file.startsWith(".") &&
			file.endsWith(".md") &&
			file.toLowerCase() !== "readme.md" &&
			!consumed.has(file.slice(0, -3))
	);
}

if (import.meta.main) {
	const pre = existsSync(".changeset/pre.json")
		? JSON.parse(readFileSync(".changeset/pre.json", "utf8"))
		: undefined;
	const pending = pendingChangesets(readdirSync(".changeset"), pre);
	if (
		pending.length &&
		(process.env.GITHUB_EVENT_NAME === "pull_request" ||
			includesVersionPackages(process.env.BASE_SHA))
	) {
		throw new Error(
			`Version Packages would skip publishing. Wait for Handle Changesets to refresh it. Pending changesets: ${pending.join(", ")}`
		);
	}
}
