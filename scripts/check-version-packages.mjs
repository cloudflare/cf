import { existsSync, readFileSync, readdirSync } from "node:fs";

// Each candidate includes its own PR and the PRs ahead of it in the queue.
export function includesVersionPackages(entries, sha) {
	const candidate = entries.find((entry) => entry.headCommit?.oid === sha);
	if (!candidate) {
		throw new Error(
			`No merge queue entry for ${sha}. Check the latest candidate.`
		);
	}
	return entries.some(
		({ position, pullRequest }) =>
			position <= candidate.position &&
			!pullRequest.isCrossRepository &&
			pullRequest.headRefName === "changeset-release/main"
	);
}

async function releaseInQueue() {
	const [owner, repo] = process.env.GITHUB_REPOSITORY.split("/");
	// GitHub builds at most 100 queue entries concurrently.
	const response = await fetch("https://api.github.com/graphql", {
		method: "POST",
		headers: {
			Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
			"Content-Type": "application/json",
		},
		body: JSON.stringify({
			query: `query($owner: String!, $repo: String!) {
				repository(owner: $owner, name: $repo) {
					mergeQueue(branch: "main") {
						entries(first: 100) {
							nodes { position headCommit { oid } pullRequest { headRefName isCrossRepository } }
						}
					}
				}
			}`,
			variables: { owner, repo },
		}),
	});
	if (!response.ok) {
		throw new Error(`Failed to read the merge queue: HTTP ${response.status}`);
	}
	const { data, errors } = await response.json();
	if (errors?.length) {
		throw new Error(errors[0].message);
	}
	return includesVersionPackages(
		data.repository.mergeQueue.entries.nodes,
		process.env.GITHUB_SHA
	);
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
			(await releaseInQueue()))
	) {
		throw new Error(
			`Version Packages would skip publishing. Wait for Handle Changesets to refresh it. Pending changesets: ${pending.join(", ")}`
		);
	}
}
