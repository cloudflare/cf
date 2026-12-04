import { setTimeout } from "node:timers/promises";
import type { Operation } from "#api";
import type { CommandClientArgs } from "#lib/auth.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
import type { Argv } from "yargs";
import { createCommandClient, getAccountId } from "#lib/auth.js";
import { confirmDelete } from "#lib/prompt.js";
import { isUUID } from "#lib/resolve.js";

export function transferOptions(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.positional("database-id", {
			type: "string",
			demandOption: true,
			description: "D1 database ID (UUID)",
		})
		.option("force", {
			alias: "f",
			type: "boolean",
			default: false,
			description: "Skip confirmation for the remote operation",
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

export type TransferRequest = (
	body: object
) => Promise<Record<string, unknown>>;

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function openRemoteTransfer(
	argv: CommandClientArgs & { "database-id": string; force: boolean },
	operation: Operation,
	message: string
): Promise<TransferRequest | undefined> {
	if (!(await confirmDelete({ force: argv.force, message }))) {
		return;
	}
	const client = await createCommandClient(argv);
	const accountId = await getAccountId();
	argv.accountId = accountId;
	const path = { account_id: accountId, database_id: argv["database-id"] };
	return async (body) => {
		const response = await client.send(
			operation,
			{ ...path, body },
			// Only a request with a bookmark is known to be safe to repeat.
			"current_bookmark" in body ? undefined : { maxRetries: 0 }
		);
		if (!isRecord(response)) {
			throw new Error("D1 returned an invalid transfer response.");
		}
		return response;
	};
}

export async function pollTransfer(
	action: "import" | "export",
	response: Record<string, unknown>,
	poll: (bookmark: string) => Promise<Record<string, unknown>>
): Promise<Record<string, unknown>> {
	for (;;) {
		if (response.success === false || response.status === "error") {
			const errors = Array.isArray(response.errors)
				? response.errors.filter(
						(error): error is string => typeof error === "string"
					)
				: [];
			const detail =
				typeof response.error === "string" ? response.error : errors.join("\n");
			throw new Error(
				detail ? `D1 ${action} failed. ${detail}` : `D1 ${action} failed.`
			);
		}
		if (response.status === "complete" && isRecord(response.result)) {
			return response.result;
		}
		if (
			response.status !== "active" ||
			typeof response.at_bookmark !== "string" ||
			!response.at_bookmark
		) {
			throw new Error(`D1 returned an invalid ${action} status or bookmark.`);
		}
		await setTimeout(250);
		response = await poll(response.at_bookmark);
	}
}

export async function fetchSignedTransfer(
	url: string,
	action: "upload" | "download",
	init?: RequestInit & { duplex?: "half" }
): Promise<Response> {
	let response: Response;
	try {
		if (new URL(url).protocol !== "https:") {
			throw new Error("Signed transfer URL must use HTTPS.");
		}
		response = await fetch(url, { ...init, redirect: "error" });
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
