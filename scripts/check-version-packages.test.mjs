import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
	includesVersionPackages,
	pendingChangesets,
} from "./check-version-packages.mjs";

await test("looks for the release across the whole group", (context) => {
	const cwd = mkdtempSync(join(tmpdir(), "cf-release-"));
	context.after(() => rmSync(cwd, { recursive: true, force: true }));
	const git = (...args) =>
		execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
	const write = (file, text) => writeFileSync(join(cwd, file), text);
	function commit(message) {
		git("add", ".");
		git("commit", "-qm", message);
	}

	git("init", "--quiet");
	git("config", "user.name", "Release Test");
	git("config", "user.email", "release@example.com");
	mkdirSync(join(cwd, "packages/cli"), { recursive: true });
	write("packages/cli/package.json", '{"version":"1.0.0"}');
	write("packages/cli/CHANGELOG.md", "## 1.0.0\n");
	commit("Base");
	const base = git("rev-parse", "HEAD");

	write("packages/cli/CHANGELOG.md", "## 1.0.1\n");
	commit("Hotfix cleanup");
	assert.equal(includesVersionPackages(base, cwd), false);
	write("packages/cli/package.json", '{"version":"1.1.0"}');
	commit("Version change without matching release notes");
	assert.equal(includesVersionPackages(base, cwd), false);

	write("packages/cli/CHANGELOG.md", "## 1.1.0\n\n## 1.0.1\n");
	commit("Version Packages");
	assert.equal(includesVersionPackages(base, cwd), true);
	mkdirSync(join(cwd, ".changeset"));
	write(".changeset/next.md", "Later change");
	commit("Another PR in the group");
	assert.equal(includesVersionPackages(base, cwd), true);
});

await test("only excludes consumed changesets while in prerelease mode", () => {
	const files = ["README.md", "config.json", ".hidden.md", "old.md", "new.md"];
	const pre = { mode: "pre", changesets: ["old"] };
	assert.deepEqual(pendingChangesets(files), ["old.md", "new.md"]);
	assert.deepEqual(pendingChangesets(files, pre), ["new.md"]);
	assert.deepEqual(pendingChangesets(files, { ...pre, mode: "exit" }), [
		"old.md",
		"new.md",
	]);
	assert.deepEqual(pendingChangesets(["README.md", "old.md"], pre), []);
});
