import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { UserError } from "@cloudflare/workers-utils";
import { openTransfer, transferOptions } from "../transfer.js";
import { checkForSQLiteBinary } from "./check-for-sqlite-binary.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { PollingFailure, Transfer, TransferRequest } from "../transfer.js";
import type { Argv, CommandModule } from "yargs";
import { importD1 } from "#lib/api-operations.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { withTelemetry } from "#lib/telemetry/index.js";
import { log } from "#lib/ui/log.js";
import { sanitizeTerminalText } from "#lib/ui/sanitize.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return transferOptions(yargs).option("file", {
		type: "string",
		demandOption: true,
		description: "A .sql file to ingest",
	});
}

type Args = InferArgs<typeof builder>;

type ImportInitResponse = { filename: string; upload_url: string };
type ImportPollingResponse = {
	success: true;
	at_bookmark: string;
	messages?: string[];
} & (
	| { status: "active" }
	| { status: "error"; errors?: string[]; error?: string }
	| {
			status: "complete";
			result: {
				num_queries: number;
				final_bookmark?: string;
				meta?: { duration: number; rows_read: number; rows_written: number };
			};
	  }
);

// Wrangler's executeRemotely file branch, uploadAndBeginIngestion and pollUntilComplete:
// https://github.com/cloudflare/workers-sdk/blob/61ffeeaecf19fc66284b01d3966aa16b1986fd40/packages/wrangler/src/d1/execute.ts#L431
async function importSql(transfer: Transfer, file: string) {
	const { post } = transfer;
	const hash = createHash("md5");
	for await (const chunk of createReadStream(file)) {
		hash.update(chunk);
	}
	const etag = hash.digest("hex");
	log.info(
		"Note: if the execution fails to complete, your DB will return to its original state and you can safely retry."
	);
	const initResponse = await withProgress(
		"Checking if file needs uploading",
		() =>
			post<ImportInitResponse | ImportPollingResponse | PollingFailure>({
				action: "init",
				etag,
			})
	);

	const uploadRequired = "upload_url" in initResponse;
	if (!uploadRequired && initResponse.success) {
		log.info("File already uploaded. Processing.");
	}
	const firstPollResponse = uploadRequired
		? await uploadAndBeginIngestion(transfer, file, etag, initResponse)
		: initResponse;
	const finalResponse = await pollUntilComplete(firstPollResponse, post);
	const { num_queries, final_bookmark, meta } = finalResponse.result;
	if (meta) {
		log.info(
			`Executed ${num_queries} queries in ${meta.duration.toFixed(2)}ms (${meta.rows_read} rows read, ${meta.rows_written} rows written)`
		);
	}
	if (final_bookmark) {
		log.info(
			`Database is currently at bookmark ${sanitizeTerminalText(final_bookmark)}.`
		);
	}
	return finalResponse.result;
}

async function uploadAndBeginIngestion(
	{ post, fetchFile }: Transfer,
	file: string,
	etag: string,
	{ upload_url, filename }: ImportInitResponse
) {
	const { size } = await stat(file);
	const uploadResponse = await withProgress(
		`Uploading ${sanitizeTerminalText(filename)}`,
		() => {
			const source = createReadStream(file);
			// Node's stream and fetch declarations use different Web Stream types.
			const body = Readable.toWeb(source, {
				strategy: new ByteLengthQueuingStrategy({
					highWaterMark: source.readableHighWaterMark,
				}),
			}) as unknown as ReadableStream<Uint8Array>;
			return fetchFile(upload_url, "upload", {
				method: "PUT",
				headers: { "Content-Length": String(size) },
				body,
				duplex: "half",
			});
		}
	);
	await uploadResponse.body?.cancel();
	if (uploadResponse.status !== 200) {
		throw new UserError("File could not be uploaded. Please retry.", {
			telemetryMessage: "d1 execute import file upload failed",
		});
	}
	const etagResponse = uploadResponse.headers.get("etag");
	if (!etagResponse) {
		throw new UserError("File did not upload successfully. Please retry.", {
			telemetryMessage: "d1 execute import upload missing etag",
		});
	}
	if (etag !== etagResponse.replace(/^"|"$/g, "")) {
		throw new UserError(
			"File contents did not upload successfully. Please retry.",
			{ telemetryMessage: "d1 execute import upload etag mismatch" }
		);
	}
	log.info("Uploading complete.");

	return post<ImportPollingResponse | PollingFailure>({
		action: "ingest",
		filename,
		etag,
	});
}

async function pollUntilComplete(
	response: ImportPollingResponse | PollingFailure,
	post: TransferRequest
): Promise<Extract<ImportPollingResponse, { status: "complete" }>> {
	if (!response.success) {
		throw new UserError(response.error, {
			telemetryMessage: "d1 execute import polling failed",
		});
	}
	response.messages?.forEach((line) => log.info(sanitizeTerminalText(line)));

	if (response.status === "complete") {
		return response;
	} else if (response.status === "error") {
		throw new UserError(
			response.errors?.join("\n") || response.error || "D1 import failed.",
			{ telemetryMessage: false }
		);
	} else {
		if (response.status !== "active" || !response.at_bookmark) {
			throw new Error("D1 returned an invalid import status or bookmark.");
		}
		const newResponse = await post<ImportPollingResponse | PollingFailure>({
			action: "poll",
			current_bookmark: response.at_bookmark,
		});
		return pollUntilComplete(newResponse, post);
	}
}

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "import <database-id>",
	describe: "Import an SQL file into D1",
	builder,
	handler: async (argv) => {
		const databaseId = argv["database-id"];
		if (argv.dryRun) {
			formatOutput({
				command: "cf d1 import",
				databaseId,
				file: argv.file,
				dryRun: true,
				...(argv.local && { local: true, persistTo: argv.persistTo }),
			});
			return;
		}
		await checkForSQLiteBinary(argv.file);

		const warning =
			"⚠️ This process may take some time, during which your D1 database will be unavailable to serve queries.";
		if (!argv.local && argv.force) {
			log.warn(warning);
		}
		const transfer = await openTransfer(argv, importD1, warning);
		if (transfer) {
			log.info(
				`Executing on ${argv.local ? "local" : "remote"} database ${databaseId}:`
			);
			formatOutput(await importSql(transfer, argv.file));
		}
	},
};

export default withTelemetry(command, {
	command: "d1 import",
	recordArgs: false,
});
