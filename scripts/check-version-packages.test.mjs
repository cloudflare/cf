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

await test("checks the combined cf release against the queue's base", (context) => {
	const cwd = mkdtempSync(join(tmpdir(), "cf-version-packages-"));
	context.after(() => rmSync(cwd, { recursive: true, force: true }));
	const manifest = join(cwd, "packages/cli/package.json");
	const changesets = join(cwd, ".changeset");
	mkdirSync(join(cwd, "packages/cli"), { recursive: true });
	mkdirSync(changesets);
	writeFileSync(join(changesets, "README.md"), "# Changesets");
	writeFileSync(join(changesets, "config.json"), "{}");
	writeFileSync(manifest, JSON.stringify({ name: "cf", version: "1.0.0" }));
	const git = (args) =>
		execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
	git(["init", "--quiet"]);
	git(["add", "."]);
	const base = git(["write-tree"]);
	const check = () =>
		spawnSync(process.execPath, [script, base], { cwd, encoding: "utf8" });

	// A dependency edit and an ordinary changeset must be able to land.
	writeFileSync(
		manifest,
		JSON.stringify({ name: "cf", version: "1.0.0", dependencies: { foo: "2" } })
	);
	const extra = join(changesets, "new-fix.md");
	writeFileSync(extra, '---\n"cf": patch\n---\n\nA fix\n');
	assert.equal(check().status, 0);

	// VP prepared before the fix consumed its own files but missed new-fix.
	writeFileSync(manifest, JSON.stringify({ name: "cf", version: "1.1.0" }));
	const stale = check();
	assert.equal(stale.status, 1);
	assert.match(stale.stderr, /Pending changesets: new-fix\.md/);
	rmSync(extra);
	assert.equal(check().status, 0);

	// In pre mode, versioning records consumed IDs while retaining the files.
	writeFileSync(
		join(changesets, "previous.md"),
		'---\n"cf": patch\n---\n\nPrevious\n'
	);
	writeFileSync(
		join(changesets, "pre.json"),
		JSON.stringify({ mode: "pre", changesets: ["previous"] })
	);
	assert.equal(check().status, 0);
	writeFileSync(extra, '---\n"cf": patch\n---\n\nA fix\n');
	assert.match(check().stderr, /Pending changesets: new-fix\.md\n/);
});
