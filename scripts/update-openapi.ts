#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import timers from "node:timers/promises";
import { x } from "tinyexec";

const SCRIPT_DIR = import.meta.dirname;
const REPO_ROOT = resolve(SCRIPT_DIR, "..");
const CLI_PACKAGE_JSON = "packages/cli/package.json";
const CLI_PACKAGE_JSON_PATH = join(REPO_ROOT, CLI_PACKAGE_JSON);
const OPENAPI_REPOSITORY = "cloudflare/api-schemas";
const OPENAPI_BRANCH = "main";
const OPENAPI_FILE = "openapi.json";
const OPENAPI_VERSION_PATTERN = /^[0-9a-f]{40}$/;
const UPDATE_COMMIT_PATTERN =
	/^chore: update (?:Forge and )?OpenAPI to [0-9a-f]{12}$/;
const UPDATE_COMMIT_EMAIL =
	"41898282+github-actions[bot]@users.noreply.github.com";
// Keep managing the existing OpenAPI PR branch after renaming the workflow.
const UPDATE_BRANCH = process.env.UPDATE_BRANCH ?? "automation/update-forge";
const BASE_BRANCH = process.env.BASE_BRANCH ?? "main";
const GITHUB_API_URL = process.env.GITHUB_API_URL ?? "https://api.github.com";
const GITHUB_SERVER_URL = process.env.GITHUB_SERVER_URL ?? "https://github.com";
const CF_GITHUB_TOKEN = process.env.GH_TOKEN ?? process.env.GITHUB_TOKEN;
const GITHUB_ATTEMPTS = 3;
const GITHUB_TIMEOUT_MS = 30_000;
const TRANSIENT_ERROR_CODES = new Set([
	"ECONNRESET",
	"ECONNREFUSED",
	"EAI_AGAIN",
	"ETIMEDOUT",
	"ENETUNREACH",
	"EHOSTUNREACH",
	"UND_ERR_SOCKET",
	"UND_ERR_CONNECT_TIMEOUT",
	"UND_ERR_HEADERS_TIMEOUT",
	"UND_ERR_BODY_TIMEOUT",
]);

type JsonObject = Record<string, unknown>;
type UpdatePullRequest = { number: number; headSha: string };
type ManagedUpdateCommit = { parentSha: string };

function logStep(message: string): void {
	console.log(`\n==> ${message}`);
}

function isObject(value: unknown): value is JsonObject {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function subprocessEnvironment(
	environment: NodeJS.ProcessEnv
): NodeJS.ProcessEnv {
	// tinyexec merges env into process.env. Explicitly unset omitted keys so
	// sanitized Forge environments cannot regain the cf credentials.
	const normalizeKey = (key: string) =>
		process.platform === "win32" ? key.toUpperCase() : key;
	const values = new Map<string, string | undefined>();
	for (const key of Object.keys(environment).sort()) {
		const normalized = normalizeKey(key);
		if (!values.has(normalized)) {
			values.set(normalized, environment[key]);
		}
	}
	const keys = new Set([
		...Object.keys(process.env),
		...Object.keys(environment),
	]);
	return Object.fromEntries(
		[...keys].map((key) => [key, values.get(normalizeKey(key))])
	);
}

export async function run(
	command: string,
	args: string[],
	options: { cwd?: string; env?: NodeJS.ProcessEnv } = {}
): Promise<void> {
	// Let fetch's socket events and idle timers run during builds. tinyexec also
	// resolves package-manager shims on Windows without shell argument quoting.
	await x(command, args, {
		throwOnError: true,
		nodeOptions: {
			cwd: options.cwd ?? REPO_ROOT,
			env: subprocessEnvironment(options.env ?? process.env),
			stdio: "inherit",
		},
	});
}

async function output(
	command: string,
	args: string[],
	cwd = REPO_ROOT,
	environment: NodeJS.ProcessEnv = process.env
): Promise<string> {
	const result = await x(command, args, {
		throwOnError: true,
		nodeOptions: {
			cwd,
			env: subprocessEnvironment(environment),
			stdio: ["ignore", "pipe", "inherit"],
		},
	});
	return result.stdout.trim();
}

function githubGitEnvironment(token: string): NodeJS.ProcessEnv {
	return {
		...process.env,
		GIT_CONFIG_COUNT: "1",
		GIT_CONFIG_KEY_0: "http.https://github.com/.extraheader",
		GIT_CONFIG_VALUE_0: `AUTHORIZATION: basic ${Buffer.from(
			`x-access-token:${token}`
		).toString("base64")}`,
	};
}

async function inferRepository(): Promise<string> {
	if (process.env.GITHUB_REPOSITORY) {
		return process.env.GITHUB_REPOSITORY;
	}

	const remote = await output("git", ["remote", "get-url", "origin"]);
	const match = remote.match(/github\.com[/:]([^/]+\/[^/]+?)(?:\.git)?$/);
	if (!match?.[1]) {
		throw new Error(`Could not infer GitHub repository from origin: ${remote}`);
	}
	return match[1];
}

async function githubJson(
	path: string,
	init: RequestInit = {}
): Promise<unknown> {
	return githubRequest(
		path,
		init,
		CF_GITHUB_TOKEN,
		"application/vnd.github+json",
		readJson
	);
}

export async function githubResponse(
	path: string,
	init: RequestInit = {},
	token?: string,
	accept = "application/vnd.github+json"
): Promise<Response> {
	return githubRequest(path, init, token, accept, async (response) => response);
}

function readJson(response: Response): Promise<unknown> {
	return response.status === 204 ? Promise.resolve(undefined) : response.json();
}

class GitHubRequestError extends Error {
	readonly retryable: boolean;

	constructor(message: string, retryable: boolean, cause?: unknown) {
		super(message, { cause });
		this.name = "GitHubRequestError";
		this.retryable = retryable;
	}
}

function isTransientTransportError(error: unknown): boolean {
	if (!isObject(error)) {
		return false;
	}
	if (typeof error.code === "string") {
		return TRANSIENT_ERROR_CODES.has(error.code);
	}
	if (error.cause !== undefined) {
		return isTransientTransportError(error.cause);
	}
	if (error instanceof AggregateError) {
		return error.errors.some(isTransientTransportError);
	}
	return (
		error instanceof Error &&
		(error.name === "TimeoutError" ||
			(error instanceof TypeError &&
				["fetch failed", "terminated"].includes(error.message)))
	);
}

export function formatError(error: unknown, seen = new Set<unknown>()): string {
	if (!isObject(error)) {
		return String(error);
	}
	if (seen.has(error)) {
		return "[circular error cause]";
	}
	seen.add(error);
	const name = typeof error.name === "string" ? error.name : "Error";
	const message =
		typeof error.message === "string" ? error.message : "Unknown error";
	const code = typeof error.code === "string" ? ` (${error.code})` : "";
	const details = [`${name}: ${message}${code}`];
	if (error.cause !== undefined) {
		details.push(`Caused by: ${formatError(error.cause, seen)}`);
	}
	if (error instanceof AggregateError) {
		for (const nested of error.errors) {
			details.push(`Caused by: ${formatError(nested, seen)}`);
		}
	}
	// Select error fields explicitly: subprocess errors can also contain env
	// credentials, and fetch errors can contain request headers or bodies.
	return details.join("\n");
}

async function waitToRetry(error: unknown, attempt: number): Promise<void> {
	const milliseconds = 1000 * 2 ** (attempt - 1);
	console.warn(
		`${formatError(error)}\nRetrying after ${milliseconds} ms (attempt ${attempt + 1}/${GITHUB_ATTEMPTS}).`
	);
	await timers.setTimeout(milliseconds);
}

async function githubRequest<T>(
	path: string,
	init: RequestInit,
	token: string | undefined,
	accept: string,
	readResponse: (response: Response) => Promise<T>
): Promise<T> {
	const method = (init.method ?? "GET").toUpperCase();
	// Our PATCH requests assign absolute PR fields and can be repeated. PR
	// creation needs reconciliation before a POST can be repeated.
	const attempts = ["GET", "HEAD", "PATCH"].includes(method)
		? GITHUB_ATTEMPTS
		: 1;
	const headers = new Headers(init.headers);
	headers.set("Accept", accept);
	headers.set("X-GitHub-Api-Version", "2022-11-28");
	headers.set("User-Agent", "cloudflare-cf-openapi-updater");
	if (token) {
		headers.set("Authorization", `Bearer ${token}`);
	}
	if (init.body) {
		headers.set("Content-Type", "application/json");
	}

	for (let attempt = 1; ; attempt++) {
		try {
			const timeout = AbortSignal.timeout(GITHUB_TIMEOUT_MS);
			const signal = init.signal
				? AbortSignal.any([init.signal, timeout])
				: timeout;
			const response = await fetch(`${GITHUB_API_URL}${path}`, {
				...init,
				headers,
				signal,
			});
			if (!response.ok) {
				const detail = await response.text();
				throw new GitHubRequestError(
					`GitHub API ${method} ${path} failed (${response.status} ${response.statusText}): ${detail}`,
					false
				);
			}
			return await readResponse(response);
		} catch (cause) {
			const error =
				cause instanceof GitHubRequestError
					? cause
					: new GitHubRequestError(
							`GitHub API ${method} ${path} failed`,
							!init.signal?.aborted && isTransientTransportError(cause),
							cause
						);
			if (!error.retryable || attempt >= attempts) {
				throw error;
			}
			await waitToRetry(error, attempt);
		}
	}
}

/**
 * Read the pinned OpenAPI revision from the cf package.json source.
 *
 * The revision is a cloudflare/api-schemas commit stored in
 * `config.openApiVersion`.
 *
 * @throws {Error} When the source is not JSON or has no valid revision.
 */
export function extractOpenApiVersion(source: string, label: string): string {
	const packageJson: unknown = JSON.parse(source);
	const version =
		isObject(packageJson) && isObject(packageJson.config)
			? packageJson.config.openApiVersion
			: undefined;
	if (typeof version !== "string" || !OPENAPI_VERSION_PATTERN.test(version)) {
		throw new Error(`Could not read config.openApiVersion from ${label}`);
	}
	return version;
}

/**
 * Pin a new OpenAPI revision in the cf package.json source.
 *
 * Only `config.openApiVersion` changes; tab indentation and the trailing
 * newline are kept.
 *
 * @throws {Error} When the source has no valid revision to replace or the new
 * revision is not a commit SHA.
 */
export function setOpenApiVersion(
	source: string,
	version: string,
	label: string
): string {
	extractOpenApiVersion(source, label);
	if (!OPENAPI_VERSION_PATTERN.test(version)) {
		throw new Error(`Invalid OpenAPI revision: ${version}`);
	}
	const packageJson = JSON.parse(source) as { config: JsonObject };
	packageJson.config.openApiVersion = version;
	return `${JSON.stringify(packageJson, null, "\t")}\n`;
}

/**
 * Find the latest cloudflare/api-schemas revision of the OpenAPI document that
 * packages/cli/generate.ts downloads.
 *
 * @throws {Error} When GitHub returns no commit with a valid SHA.
 */
export async function getLatestOpenApiRevision(): Promise<{
	version: string;
}> {
	const query = new URLSearchParams({
		sha: OPENAPI_BRANCH,
		path: OPENAPI_FILE,
		per_page: "1",
	});
	const commits = await githubRequest(
		`/repos/${OPENAPI_REPOSITORY}/commits?${query}`,
		{},
		undefined,
		"application/vnd.github+json",
		readJson
	);
	const latest = Array.isArray(commits) ? commits[0] : undefined;
	if (
		!isObject(latest) ||
		typeof latest.sha !== "string" ||
		!OPENAPI_VERSION_PATTERN.test(latest.sha)
	) {
		throw new Error(
			`${OPENAPI_REPOSITORY}@${OPENAPI_BRANCH} has no valid ${OPENAPI_FILE} revision`
		);
	}
	return { version: latest.sha };
}

/**
 * Generation and checks run the pinned forge build, which needs none of the
 * cf credentials used for branch updates and PR creation. Remove inherited
 * GitHub tokens and injected Git authentication from their environment to
 * avoid unnecessary credentials.
 */
export function getForgeEnvironment(
	environment: NodeJS.ProcessEnv = process.env
): NodeJS.ProcessEnv {
	// Windows environment variable names are case-insensitive.
	return Object.fromEntries(
		Object.entries(environment).filter(([key]) => {
			const name = key.toUpperCase();
			return (
				!["GH_TOKEN", "GITHUB_TOKEN", "FORGE_GITHUB_TOKEN"].includes(name) &&
				name !== "GIT_CONFIG_PARAMETERS" &&
				!/^GIT_CONFIG_(?:COUNT|KEY_\d+|VALUE_\d+)$/.test(name)
			);
		})
	);
}

async function getOpenUpdatePullRequest(
	repository: string
): Promise<UpdatePullRequest | undefined> {
	const [owner, name, ...rest] = repository.split("/");
	if (!owner || !name || rest.length > 0) {
		throw new Error(`Invalid GitHub repository: ${repository}`);
	}
	const query = new URLSearchParams({
		base: BASE_BRANCH,
		head: `${owner}:${UPDATE_BRANCH}`,
		state: "open",
	});
	const pulls = await githubJson(`/repos/${repository}/pulls?${query}`);
	if (!Array.isArray(pulls)) {
		throw new Error("GitHub pull request response was not an array");
	}
	const first = pulls[0];
	if (first === undefined) {
		return undefined;
	}
	if (
		!isObject(first) ||
		typeof first.number !== "number" ||
		!isObject(first.head) ||
		typeof first.head.sha !== "string"
	) {
		throw new Error("Open update pull request has invalid metadata");
	}
	return { number: first.number, headSha: first.head.sha };
}

export async function getManagedUpdateCommit(
	repository: string,
	updatePr: UpdatePullRequest
): Promise<ManagedUpdateCommit | undefined> {
	const query = new URLSearchParams({ per_page: "2" });
	const commits = await githubJson(
		`/repos/${repository}/pulls/${updatePr.number}/commits?${query}`
	);
	if (!Array.isArray(commits)) {
		throw new Error("GitHub pull request commits response was not an array");
	}
	if (commits.length !== 1) {
		return undefined;
	}

	const [commit] = commits;
	if (
		!isObject(commit) ||
		commit.sha !== updatePr.headSha ||
		!isObject(commit.commit) ||
		!isObject(commit.commit.author) ||
		commit.commit.author.email !== UPDATE_COMMIT_EMAIL ||
		!isObject(commit.commit.committer) ||
		commit.commit.committer.email !== UPDATE_COMMIT_EMAIL ||
		typeof commit.commit.message !== "string" ||
		!UPDATE_COMMIT_PATTERN.test(commit.commit.message) ||
		!Array.isArray(commit.parents) ||
		commit.parents.length !== 1 ||
		!isObject(commit.parents[0]) ||
		typeof commit.parents[0].sha !== "string"
	) {
		return undefined;
	}
	return { parentSha: commit.parents[0].sha };
}

/**
 * Read the OpenAPI revision proposed by the update branch.
 *
 * Returns `undefined` when the branch predates the package.json pin, so the
 * managed PR is refreshed rather than the update failing.
 *
 * @throws {Error} When GitHub returns invalid file content.
 */
async function getProposedOpenApiVersion(
	repository: string
): Promise<string | undefined> {
	const query = new URLSearchParams({ ref: UPDATE_BRANCH });
	const result = await githubJson(
		`/repos/${repository}/contents/${CLI_PACKAGE_JSON}?${query}`
	);
	if (
		!isObject(result) ||
		typeof result.content !== "string" ||
		result.encoding !== "base64"
	) {
		throw new Error(
			`Update branch returned invalid ${CLI_PACKAGE_JSON} content`
		);
	}
	const source = Buffer.from(result.content, "base64").toString("utf8");
	try {
		return extractOpenApiVersion(
			source,
			`${UPDATE_BRANCH}:${CLI_PACKAGE_JSON}`
		);
	} catch (error) {
		console.warn(formatError(error));
		return undefined;
	}
}

/**
 * Pin a new OpenAPI revision in the local `packages/cli/package.json`.
 *
 * Rewrites the file in place.
 *
 * @throws {Error} When the file cannot be read or written, has no valid
 * revision to replace, or `version` is not a commit SHA.
 */
function updateOpenApiVersion(version: string): void {
	const source = readFileSync(CLI_PACKAGE_JSON_PATH, "utf8");
	writeFileSync(
		CLI_PACKAGE_JSON_PATH,
		setOpenApiVersion(source, version, CLI_PACKAGE_JSON_PATH)
	);
}

async function assertCleanWorktree(): Promise<void> {
	const status = await output("git", ["status", "--porcelain"]);
	if (status) {
		throw new Error(
			"Refusing to update OpenAPI because the working tree is not clean"
		);
	}
}

function changesetPath(version: string): string {
	return `.changeset/update-openapi-${version.slice(0, 12)}.md`;
}

/**
 * Whether an update changes more than its own bookkeeping: the package.json
 * pin and the changeset. A schema revision that leaves the generated output
 * unchanged would otherwise ship an empty minor release.
 */
export function changesGeneratedOutput(
	changedPaths: string[],
	version: string
): boolean {
	const bookkeeping = new Set([CLI_PACKAGE_JSON, changesetPath(version)]);
	return changedPaths.some((path) => !bookkeeping.has(path));
}

function writeChangeset(version: string): void {
	writeFileSync(
		join(REPO_ROOT, changesetPath(version)),
		`---
"cf": minor
---

Update the generated command surface for Cloudflare API schemas revision
\`${version}\`.
`
	);
}

async function getRemoteBranchSha(
	environment: NodeJS.ProcessEnv = process.env
): Promise<string | undefined> {
	const result = await x(
		"git",
		[
			"ls-remote",
			"--exit-code",
			"--heads",
			"origin",
			`refs/heads/${UPDATE_BRANCH}`,
		],
		{
			nodeOptions: {
				cwd: REPO_ROOT,
				env: subprocessEnvironment(environment),
				stdio: ["ignore", "pipe", "inherit"],
			},
		}
	);
	if (result.exitCode === 2) {
		return undefined;
	}
	if (result.exitCode !== 0) {
		throw new Error(`git ls-remote failed with status ${result.exitCode}`);
	}
	const sha = result.stdout.trim().split(/\s+/, 1)[0];
	if (!sha) {
		throw new Error("git ls-remote returned no branch SHA");
	}
	return sha;
}

export async function createOrUpdatePullRequest(
	repository: string,
	prNumber: number | undefined,
	title: string,
	body: string
): Promise<void> {
	if (!CF_GITHUB_TOKEN) {
		throw new Error("GH_TOKEN or GITHUB_TOKEN is required to create a PR");
	}

	if (prNumber !== undefined) {
		await githubJson(`/repos/${repository}/pulls/${prNumber}`, {
			method: "PATCH",
			body: JSON.stringify({ title, body }),
		});
		console.log(`Updated PR #${prNumber}.`);
		return;
	}

	for (let attempt = 1; ; attempt++) {
		try {
			const created = await githubJson(`/repos/${repository}/pulls`, {
				method: "POST",
				body: JSON.stringify({
					base: BASE_BRANCH,
					head: UPDATE_BRANCH,
					title,
					body,
				}),
			});
			if (!isObject(created) || typeof created.html_url !== "string") {
				throw new Error("Created pull request has no html_url");
			}
			console.log(created.html_url);
			return;
		} catch (error) {
			if (!(error instanceof GitHubRequestError) || !error.retryable) {
				throw error;
			}
			// GitHub may have created the PR even though its response was lost.
			// Reconcile even the final attempt before reporting a failed creation.
			if (attempt < GITHUB_ATTEMPTS) {
				await waitToRetry(error, attempt);
			}
			const existing = await getOpenUpdatePullRequest(repository);
			if (existing !== undefined) {
				await createOrUpdatePullRequest(
					repository,
					existing.number,
					title,
					body
				);
				return;
			}
			if (attempt >= GITHUB_ATTEMPTS) {
				throw error;
			}
		}
	}
}

export async function closePullRequest(
	repository: string,
	prNumber: number,
	comment?: string
): Promise<void> {
	if (!CF_GITHUB_TOKEN) {
		throw new Error("GH_TOKEN or GITHUB_TOKEN is required to close a PR");
	}
	if (comment !== undefined) {
		await githubJson(`/repos/${repository}/issues/${prNumber}/comments`, {
			method: "POST",
			body: JSON.stringify({ body: comment }),
		});
	}
	await githubJson(`/repos/${repository}/pulls/${prNumber}`, {
		method: "PATCH",
		body: JSON.stringify({ state: "closed" }),
	});
	console.log(`Closed superseded PR #${prNumber}.`);
}

async function main(): Promise<void> {
	const args = new Set(process.argv.slice(2));
	for (const arg of args) {
		if (arg !== "--check") {
			throw new Error("Unknown argument: " + String(arg));
		}
	}

	const checkOnly = args.has("--check");
	const repository = await inferRepository();
	logStep("Checking the latest OpenAPI revision");
	const { version } = await getLatestOpenApiRevision();
	const latest = `${OPENAPI_REPOSITORY}@${version}`;
	const current = extractOpenApiVersion(
		readFileSync(CLI_PACKAGE_JSON_PATH, "utf8"),
		CLI_PACKAGE_JSON_PATH
	);
	console.log(`Latest: ${latest}; current: ${OPENAPI_REPOSITORY}@${current}.`);

	logStep("Inspecting the managed update pull request");
	const updatePr = await getOpenUpdatePullRequest(repository);
	const managedUpdateCommit =
		updatePr === undefined
			? undefined
			: await getManagedUpdateCommit(repository, updatePr);
	if (updatePr !== undefined && managedUpdateCommit === undefined) {
		console.warn(
			`Leaving PR #${updatePr.number} unchanged because it is not a single updater-generated commit.`
		);
		return;
	}

	if (version === current) {
		if (updatePr !== undefined) {
			if (checkOnly) {
				console.log(
					`PR #${updatePr.number} is superseded and should be closed.`
				);
			} else {
				await closePullRequest(repository, updatePr.number);
			}
		}
		console.log(`Already using the latest OpenAPI revision (${latest}).`);
		return;
	}

	const proposed =
		updatePr === undefined
			? undefined
			: await getProposedOpenApiVersion(repository);
	if (
		version === proposed &&
		updatePr !== undefined &&
		managedUpdateCommit !== undefined
	) {
		const baseSha = await output("git", ["rev-parse", "HEAD"]);
		const proposedBaseSha = managedUpdateCommit.parentSha;
		if (proposedBaseSha === baseSha) {
			console.log(
				`PR #${updatePr.number} already updates to the latest OpenAPI revision (${latest}).`
			);
			return;
		}
		console.log(
			`Refreshing PR #${updatePr.number} on ${baseSha} (was based on ${proposedBaseSha}).`
		);
	} else {
		console.log(`Updating OpenAPI from ${current} to ${version}.`);
	}

	if (checkOnly) {
		return;
	}
	if (!CF_GITHUB_TOKEN) {
		throw new Error("GH_TOKEN or GITHUB_TOKEN is required to update cf");
	}
	await assertCleanWorktree();

	const forgeEnvironment = getForgeEnvironment();

	// The commands are generated by the plugin in packages/cli/generator,
	// which the pinned forge build runs. Renovate moves that pin, so only the
	// OpenAPI pin moves here.
	logStep("Pinning the OpenAPI revision");
	updateOpenApiVersion(version);

	writeChangeset(version);
	logStep("Regenerating the command surface");
	await run("pnpm", ["generate"], { env: forgeEnvironment });

	// The worktree was clean, so this lists every file the update touched.
	const changedPaths = (
		await output("git", [
			"ls-files",
			"--modified",
			"--others",
			"--exclude-standard",
		])
	)
		.split("\n")
		.filter(Boolean);
	if (!changesGeneratedOutput(changedPaths, version)) {
		// Leave the pin on the older revision until a schema change affects cf.
		// An open PR reached here is a single updater commit (checked above).
		if (updatePr !== undefined) {
			await closePullRequest(
				repository,
				updatePr.number,
				`Closing because the latest Cloudflare API schemas revision (\`${latest}\`) no longer changes the generated output. A new PR will open when a schema revision changes it.`
			);
		}
		console.log(
			`${latest} does not change the generated output; skipping the update.`
		);
		return;
	}

	logStep("Validating the generated update");
	await run("git", ["diff", "--check"], { env: forgeEnvironment });
	await run("pnpm", ["check"], { env: forgeEnvironment });

	const shortVersion = version.slice(0, 12);
	const title = `chore: update OpenAPI to ${shortVersion}`;
	const revisionUrl = `${GITHUB_SERVER_URL}/${OPENAPI_REPOSITORY}/commit/${version}`;
	const body = `Updates cf to [\`${latest}\`](${revisionUrl}).

- pins OpenAPI revision \`${version}\`
- regenerates the committed command surface with the pinned Forge package

This PR is maintained automatically by [the Update OpenAPI workflow](${GITHUB_SERVER_URL}/${repository}/actions/workflows/update-openapi.yml).
`;

	logStep("Committing the generated update");
	await run("git", ["config", "user.name", "github-actions[bot]"]);
	await run("git", ["config", "user.email", UPDATE_COMMIT_EMAIL]);
	await run("git", ["add", "--all"]);
	await run("git", ["commit", "-m", title]);

	logStep(`Pushing ${UPDATE_BRANCH}`);
	const cfGitEnvironment = githubGitEnvironment(CF_GITHUB_TOKEN);
	const remoteSha = await getRemoteBranchSha(cfGitEnvironment);
	const lease = `--force-with-lease=refs/heads/${UPDATE_BRANCH}:${remoteSha ?? ""}`;
	await run(
		"git",
		["push", lease, "origin", `HEAD:refs/heads/${UPDATE_BRANCH}`],
		{
			env: cfGitEnvironment,
		}
	);

	logStep("Creating or updating the pull request");
	await createOrUpdatePullRequest(repository, updatePr?.number, title, body);
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
	try {
		await main();
	} catch (error: unknown) {
		console.error(formatError(error));
		process.exitCode = 1;
	}
}
