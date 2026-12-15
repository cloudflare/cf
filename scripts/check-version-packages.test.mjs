import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(
	new URL("./check-version-packages.mjs", import.meta.url)
);

await test("blocks leftover changesets in stable and prerelease merge groups", (context) => {
	const cwd = mkdtempSync(join(tmpdir(), "cf-version-packages-"));
	context.after(() => rmSync(cwd, { recursive: true, force: true }));
	const git = (args) =>
		execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
	const write = (file, text) => writeFileSync(join(cwd, file), text);
	git(["init", "--quiet"]);
	mkdirSync(join(cwd, "packages/cli"), { recursive: true });
	mkdirSync(join(cwd, ".changeset"));
	write(".changeset/README.md", "# Changesets");
	write(".changeset/old.md", "Previous change");
	write("packages/cli/CHANGELOG.md", "## 1.0.0");
	git(["add", "."]);
	const base = git(["write-tree"]);
	const check = (sha = base) =>
		spawnSync(process.execPath, [script, sha], { cwd, encoding: "utf8" });

	write(".changeset/new.md", "New fix");
	assert.equal(check().status, 0);
	assert.match(check("").stderr, /Pending changesets:/);

	rmSync(join(cwd, ".changeset/old.md"));
	write("packages/cli/CHANGELOG.md", "## 1.1.0");
	assert.match(check().stderr, /Pending changesets: new\.md\r?\n/);
	rmSync(join(cwd, ".changeset/new.md"));
	assert.equal(check().status, 0);

	write(".changeset/old.md", "Previous change");
	write(
		".changeset/pre.json",
		JSON.stringify({ mode: "pre", changesets: ["old"] })
	);
	git(["add", "."]);
	assert.equal(check().status, 0);
	write(".changeset/new.md", "New fix");
	assert.match(check().stderr, /Pending changesets: new\.md\r?\n/);
});
