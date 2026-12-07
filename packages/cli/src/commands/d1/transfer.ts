import type { Operation } from "#api";
import type { CommandClientArgs } from "#lib/auth.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
import type { Argv } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import {
	createLocalFetch,
	LOCAL_ACCOUNT_ID,
	LOCAL_EXPLORER_URL,
} from "#lib/local.js";
import { confirmDelete } from "#lib/prompt.js";
import { isUUID } from "#lib/resolve.js";

export function transferOptions(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.positional("database-id", {
			type: "string",
			demandOption: true,
			description: "D1 database ID",
		})
		.option("force", {
			alias: "f",
			type: "boolean",
			default: false,
			description: "Skip confirmation (useful in scripts and CI)",
		})
		.option("dry-run", {
			type: "boolean",
			default: false,
			description: "Show what would happen without executing",
		})
		.check((argv) => {
			if (!isUUID(argv["database-id"])) {
				throw new Error("Provide the D1 database UUID as <database-id>.");
			}
			return true;
		});
}

export interface DumpOptions {
	tables: string[];
	noSchema: boolean;
	noData: boolean;
}

export type TransferRequest = <T>(body: object) => Promise<T>;

export type PollingFailure = { success: false; error: string };

type TransferFetch = (
	url: string,
	action: "upload" | "download",
	init?: RequestInit & { duplex?: "half" }
) => Promise<Response>;

export interface Transfer {
	post: TransferRequest;
	fetchFile: TransferFetch;
}

export async function openTransfer(
	argv: CommandClientArgs & { "database-id": string; force: boolean },
	operation: Operation,
	message: string
): Promise<Transfer | undefined> {
	if (!argv.local && !(await confirmDelete({ force: argv.force, message }))) {
		return;
	}
	const client = await createCommandClient(argv);
	const accountId = argv.local ? LOCAL_ACCOUNT_ID : await getAccountId();
	argv.accountId = accountId;
	const path = { account_id: accountId, database_id: argv["database-id"] };
	const post = async <T>(body: object) => {
		const response = await client.send(
			operation,
			{ ...path, body },
			// Only a request with a bookmark is known to be safe to repeat.
			"current_bookmark" in body && body.current_bookmark !== undefined
				? undefined
				: { maxRetries: 0 }
		);
		if (
			typeof response !== "object" ||
			response === null ||
			Array.isArray(response)
		) {
			throw new Error("D1 returned an invalid transfer response.");
		}
		return response as T;
	};
	if (argv.local) {
		const localFetch = createLocalFetch({
			persistTo: argv.persistTo,
			apiBaseUrl: LOCAL_EXPLORER_URL,
		});
		return {
			post,
			fetchFile: (url, action, init) =>
				fetchTransfer(localFetch, LOCAL_EXPLORER_URL, url, action, init),
		};
	}
	return {
		post,
		fetchFile: (url, action, init) =>
			fetchTransfer(fetch, undefined, url, action, init),
	};
}

async function fetchTransfer(
	fetchFile: typeof fetch,
	localBaseUrl: string | undefined,
	url: string,
	action: "upload" | "download",
	init?: RequestInit & { duplex?: "half" }
): Promise<Response> {
	let response: Response;
	try {
		const target = new URL(url);
		if (
			localBaseUrl
				? !target.href.startsWith(`${localBaseUrl}/`)
				: target.protocol !== "https:"
		) {
			throw new Error("Invalid D1 transfer URL.");
		}
		response = await fetchFile(url, { ...init, redirect: "error" });
	} catch {
		// A fetch error may contain the signed URL.
		throw new Error(`Could not ${action} the D1 SQL file.`);
	}
	if (!response.ok) {
		await response.body?.cancel();
		throw new Error(
			`Could not ${action} the D1 SQL file (HTTP ${response.status}).`
		);
	}
	return response;
}
