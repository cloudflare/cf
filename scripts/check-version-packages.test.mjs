import assert from "node:assert/strict";
import { test } from "node:test";
import {
	includesVersionPackages,
	pendingChangesets,
} from "./check-version-packages.mjs";

await test("matches the release anywhere up to the candidate", () => {
	const entries = ["first-fix", "changeset-release/main", "next-fix"].map(
		(headRefName, position) => ({
			position,
			headCommit: { oid: `sha-${position}` },
			pullRequest: { headRefName, isCrossRepository: false },
		})
	);
	assert.equal(includesVersionPackages(entries, "sha-0"), false);
	assert.equal(includesVersionPackages(entries, "sha-1"), true);
	assert.equal(includesVersionPackages(entries, "sha-2"), true);
	assert.throws(
		() => includesVersionPackages(entries, "stale"),
		/No merge queue entry/
	);
	entries[1].pullRequest.isCrossRepository = true;
	assert.equal(includesVersionPackages(entries, "sha-2"), false);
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
