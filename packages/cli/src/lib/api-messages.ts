import { stripVTControlCharacters } from "node:util";
import { afterProgress } from "./progress.js";
import { log } from "./ui/log.js";
import { sanitizeTerminalText } from "./ui/sanitize.js";

interface ApiMessage {
	code?: number;
	message?: string;
}

export function apiMessages(value: unknown): ApiMessage[] {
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
		return code !== undefined || message !== undefined
			? [{ code, message }]
			: [];
	});
}

export function logApiWarnings(messages: unknown): void {
	for (const { code, message } of apiMessages(messages)) {
		const text = sanitizeTerminalText(
			stripVTControlCharacters(message ?? "")
		).trim();
		if (text) {
			afterProgress(() =>
				log.warn(code === undefined ? text : `[${code}] ${text}`)
			);
		}
	}
}
