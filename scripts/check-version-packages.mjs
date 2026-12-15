import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";

const base = process.argv[2];
if (!base || !/^[0-9a-f]{40}$/.test(base)) {
	throw new Error("Expected the merge candidate's base SHA");
}

// A queue ref names only the last PR. A cf version bump identifies a release
// even when Version Packages was queued ahead of another change.
const manifest = "packages/cli/package.json";
const before = execFileSync("git", ["show", `${base}:${manifest}`], {
	encoding: "utf8",
});
const after = readFileSync(manifest, "utf8");
if (JSON.parse(before).version !== JSON.parse(after).version) {
	// Changesets v2 retains consumed files during prereleases and records their IDs.
	const pre = existsSync(".changeset/pre.json")
		? JSON.parse(readFileSync(".changeset/pre.json", "utf8"))
		: undefined;
	const consumed = new Set(pre?.mode === "pre" ? pre.changesets : []);
	const pending = readdirSync(".changeset").filter(
		(file) =>
			!file.startsWith(".") &&
			file.endsWith(".md") &&
			file.toLowerCase() !== "readme.md" &&
			!consumed.has(file.slice(0, -3))
	);
	if (pending.length > 0) {
		throw new Error(
			`Version Packages would skip publishing. Wait for Handle Changesets to refresh the PR, then retry. Pending changesets: ${pending.join(", ")}`
		);
	}
}
