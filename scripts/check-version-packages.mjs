import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";

const base = process.argv[2];
if (base) {
	// The queue ref only names the last PR. Look for Version Packages anywhere
	// in the group, including a prerelease that records IDs instead of deleting files.
	if (!/^[0-9a-f]{40}$/.test(base)) {
		throw new Error("Expected the merge group's base SHA");
	}
	const changes = execFileSync(
		"git",
		[
			"diff",
			"--name-status",
			"--no-renames",
			base,
			"--",
			".changeset",
			"packages/cli/CHANGELOG.md",
		],
		{ encoding: "utf8" }
	);
	if (
		!/^[AM]\tpackages\//m.test(changes) ||
		!/^(D\t\.changeset\/[^/\n]+\.md|[AM]\t\.changeset\/pre\.json)$/m.test(
			changes
		)
	) {
		process.exit(0);
	}
}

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
if (pending.length) {
	throw new Error(
		`Version Packages would skip publishing. Wait for Handle Changesets to refresh it. Pending changesets: ${pending.join(", ")}`
	);
}
