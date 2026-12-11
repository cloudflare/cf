/**
 * `cf durable-objects export` — download a Durable Object's SQLite database
 * as one file.
 *
 * Hand-written: the API streams a zip of the database and its WAL so it can
 * start sending at once. This command streams it to disk and folds the WAL
 * into the database, so users get the single file they asked for without
 * needing SQLite installed. It also names the object the way user code
 * does — Worker, class, name — rather than by namespace ID, which users
 * never see.
 */
import { createWriteStream } from "node:fs";
import { rm } from "node:fs/promises";
import { pipeline } from "node:stream/promises";
import { unpackExport } from "./unpack.js";
import type { Cloudflare } from "#lib/auth.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { Argv, CommandModule } from "yargs";
import { ApiError } from "#api";
import {
	createCommandClient,
	getAccountId,
	requestApi,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { markFilePathOptions } from "#lib/file-options.js";
import { NO_LOCAL_EQUIVALENT } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { fetchRawResponse } from "#lib/raw-fetch.js";
import { withTelemetry } from "#lib/telemetry/index.js";

interface Namespace {
	id: string;
	script?: string;
	class?: string;
	use_sqlite: boolean;
}

function builder(yargs: Argv<CommonYargsOptions>) {
	markFilePathOptions(yargs, "output");
	return yargs
		.option("worker", {
			type: "string",
			description:
				"The Worker that defines the Durable Object class. Required without --namespace-id.",
		})
		.option("class", {
			type: "string",
			description: "The Durable Object class. Required without --namespace-id.",
		})
		.option("name", {
			type: "string",
			description:
				"The name the object was created with. Required without --id.",
		})
		.option("id", {
			type: "string",
			description: "The object's 64-character hex ID, instead of its name.",
		})
		.option("jurisdiction", {
			type: "string",
			description:
				"The jurisdiction of an object selected by name: eu, fedramp, us or none (default).",
			choices: ["fedramp", "eu", "us", "none"],
		})
		.option("namespace-id", {
			type: "string",
			description:
				"The namespace ID, instead of the Worker and class, when they are ambiguous.",
		})
		.option("bookmark", {
			type: "string",
			description:
				"Export the database at a bookmark from ctx.storage.getCurrentBookmark() or ctx.storage.getBookmarkForTime().",
		})
		.option("timestamp", {
			type: "string",
			description:
				"Export the database at a Unix timestamp in seconds or an RFC 3339 time, such as 2026-12-07T08:00:00Z.",
		})
		.option("output", {
			alias: "o",
			type: "string",
			description:
				"File to write. Defaults to <name or id>.sqlite in the current directory.",
		})
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		})
		.conflicts("namespace-id", ["worker", "class"])
		.conflicts("id", ["name", "jurisdiction"])
		.conflicts("bookmark", "timestamp");
}

type Args = InferArgs<typeof builder>;

function target(argv: Args) {
	const { worker, class: cls, name } = argv;
	if (
		argv["namespace-id"] === undefined &&
		(worker === undefined || cls === undefined)
	) {
		throw new Error("Pass --worker and --class, or pass --namespace-id.");
	}
	if (name === undefined && argv.id === undefined) {
		throw new Error("Pass --name or --id to identify the object.");
	}
	return { worker, cls, name };
}

function checkBookmark(bookmark: string) {
	if (!/^[0-9a-f]{8}-[0-9a-f]{8}-[0-9a-f]{8}-[0-9a-f]{32}$/.test(bookmark)) {
		throw new Error(
			`Invalid bookmark '${bookmark}'. Use one from ctx.storage.getCurrentBookmark() or ctx.storage.getBookmarkForTime().`
		);
	}
	return bookmark;
}

const RFC3339 = /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:\d\d)$/;

/** Reads Unix seconds or RFC 3339, as `wrangler d1 time-travel` does. */
function isoTime(time: string) {
	const date = /^\d+$/.test(time)
		? new Date(Number(time) * 1000)
		: new Date(RFC3339.test(time) ? time : Number.NaN);
	if (Number.isNaN(date.getTime())) {
		throw new Error(
			`Invalid timestamp '${time}'. Use Unix seconds or an RFC 3339 time, for example 2023-07-13T08:46:42.228Z.`
		);
	}
	return date.toISOString();
}

async function listNamespaces(
	client: Cloudflare,
	accountId: string
): Promise<Namespace[]> {
	const all: Namespace[] = [];
	for (let page = 1; ; page++) {
		const batch = await requestApi<Namespace[]>(
			client,
			"GET",
			`/accounts/${accountId}/workers/durable_objects/namespaces`,
			{ query: { page, per_page: 1000 } }
		);
		if (batch.length === 0) {
			return all;
		}
		all.push(...batch);
	}
}

/** Finds the namespace of a Worker's class, or explains why it can't. */
function findNamespace(all: Namespace[], worker: string, cls: string) {
	const matches = all.filter((n) => n.script === worker && n.class === cls);
	if (matches.length > 1) {
		const ids = matches.map((n) => `  ${n.id}`).join("\n");
		throw new Error(
			`Worker ${worker} class ${cls} matches several namespaces; pass \`--namespace-id\` from:\n${ids}`
		);
	}
	const [namespace] = matches;
	if (namespace === undefined) {
		const classes = all
			.filter((n) => n.script === worker)
			.map((n) => `  ${n.class}`)
			.join("\n");
		throw new Error(
			classes
				? `Worker ${worker} has no Durable Object class ${cls}. Its classes:\n${classes}`
				: `No Worker ${worker} with Durable Object classes in this account.`
		);
	}
	if (!namespace.use_sqlite) {
		throw new Error(
			`${cls} uses the key-value storage backend; only SQLite-backed Durable Objects can be exported.`
		);
	}
	return namespace.id;
}

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "export",
	describe: "Download a Durable Object's SQLite database",
	builder,
	handler: async (argv): Promise<void> => {
		if (argv.local) {
			throw new Error(NO_LOCAL_EQUIVALENT);
		}
		const { worker, cls, name } = target(argv);
		const query = new URLSearchParams(
			argv.id === undefined
				? {
						durable_object_name: name as string,
						jurisdiction: argv.jurisdiction ?? "none",
					}
				: { durable_object_id: argv.id }
		);
		if (argv.bookmark !== undefined) {
			query.set("bookmark", checkBookmark(argv.bookmark));
		}
		if (argv.timestamp !== undefined) {
			query.set("timestamp", isoTime(argv.timestamp));
		}
		const output =
			argv.output ?? `${(name ?? argv.id)?.replace(/[^\w.-]/g, "_")}.sqlite`;

		if (argv.dryRun) {
			const accountId = (await resolveAccountIdSilent()) ?? "<account-id>";
			const namespace =
				argv["namespace-id"] ?? `<namespace of ${worker} ${cls}>`;
			await formatDryRun({
				command: "cf durable-objects export",
				method: "GET",
				url: `https://api.cloudflare.com/client/v4/accounts/${accountId}/workers/durable_objects/namespaces/${namespace}/export`,
				pathParams: { id: namespace },
				query: Object.fromEntries(query),
				bodyKind: "none",
			});
			return;
		}

		const accountId = await getAccountId();
		argv.accountId = accountId;
		const archive = `${output}.download.zip`;
		try {
			const result = await withProgress(`Exporting`, async () => {
				const namespace =
					argv["namespace-id"] ??
					findNamespace(
						await listNamespaces(await createCommandClient(argv), accountId),
						worker as string,
						cls as string
					);
				const response = await fetchRawResponse(
					`/accounts/${accountId}/workers/durable_objects/namespaces/${encodeURIComponent(namespace)}/export?${query}`,
					{ timeoutMs: null }
				).catch((error: unknown) => {
					// Any name maps to a valid ID, so a typo finds an empty object.
					// A wrong --namespace-id is a 404 too.
					if (error instanceof ApiError && error.statusCode === 404) {
						const ns =
							argv["namespace-id"] === undefined ? "" : ", --namespace-id";
						throw new Error(
							`Durable Object ${name ?? argv.id} has no stored data. Names are exact and case-sensitive; check it${ns}, and --jurisdiction.`
						);
					}
					if (error instanceof ApiError && error.statusCode === 503) {
						throw new Error(
							"Too many Durable Object exports are running. Try again in a minute."
						);
					}
					throw error;
				});
				if (response.body === null) {
					throw new Error("The export response had no body.");
				}
				await pipeline(response.body, createWriteStream(archive));
				return unpackExport(archive, output);
			});
			if (result.incomplete) {
				console.error(
					"Warning: the export could not read all of the object's history, so this file is older than the object's current state."
				);
			}
			formatOutput({ file: output, ...result });
		} finally {
			await rm(archive, { force: true });
		}
	},
};

export default withTelemetry(command, {
	command: "durable-objects export",
	recordArgs: false,
});
