import { stripVTControlCharacters } from "node:util";
import { afterProgress } from "./progress.js";
import { log } from "./ui/log.js";
import { sanitizeTerminalText } from "./ui/sanitize.js";

interface ApiMessage {
	code?: number;
	message?: string;
	detail?: string;
}

function terminalText(value: string): string {
	return sanitizeTerminalText(stripVTControlCharacters(value)).trim();
}

export function apiMessages(
	value: unknown,
	{ includeDetail = false } = {}
): ApiMessage[] {
	if (!Array.isArray(value)) {
		return [];
	}
	return value.flatMap<ApiMessage>((entry: unknown) => {
		if (typeof entry === "string") {
			return [{ message: entry }];
		}
		if (entry === null || typeof entry !== "object") {
			return [];
		}
		const data = entry as Record<string, unknown>;
		const code = typeof data.code === "number" ? data.code : undefined;
		const message = typeof data.message === "string" ? data.message : undefined;
		if (includeDetail && typeof data.detail === "string") {
			const detail = terminalText(data.detail);
			if (detail && detail !== message?.trim()) {
				return message?.trim()
					? [{ code, message, detail }]
					: [{ code, message: detail }];
			}
		}
		return code !== undefined || message !== undefined
			? [{ code, message }]
			: [];
	});
}

export function logApiWarnings(messages: unknown): void {
	for (const { code, message } of apiMessages(messages)) {
		const text = terminalText(message ?? "");
		if (text) {
			afterProgress(() =>
				log.warn(code === undefined ? text : `[${code}] ${text}`)
			);
		}
	}
}
