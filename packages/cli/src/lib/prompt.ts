import { cancel } from "@clack/prompts";
import { hasJsonErrorsFlag } from "./args.js";
import { CliExit } from "./cli-exit.js";
import { confirm as confirmDialog, prompt, select } from "./dialog.js";
import { sanitizeTerminalText } from "./ui/sanitize.js";
import { theme } from "./ui/theme.js";

/**
 * Read all of stdin as a UTF-8 string. Trailing newline (if any) is stripped
 * — so `echo "hunter2" | cf ...` works the obvious way.
 */
async function readPipedStdin(): Promise<string> {
	let stdin: typeof process.stdin;
	try {
		stdin = process.stdin;
	} catch {
		return "";
	}
	if (stdin.isTTY) {
		return "";
	}
	const chunks: Buffer[] = [];
	for await (const chunk of stdin) {
		chunks.push(Buffer.from(chunk));
	}
	const s = Buffer.concat(chunks).toString("utf-8");
	return s.endsWith("\n") ? s.slice(0, -1) : s;
}

/**
 * Prompt the user for a missing required field.
 *
 * Used by generated handlers when the user didn't pass `--<flag>` and we
 * need a value before we can build the API request.  Modes:
 *
 *   1. Interactive TTY → clack prompt (`text` or `password` depending on
 *      `kind`).  `kind` defaults to `text` and is set to `secret` only
 *      when the upstream OpenAPI schema marks the field as sensitive
 *      (forge surfaces this as `BodyParamInfo.sensitive` from
 *      `x-sensitive: true`; the generator threads it through to this
 *      `options.kind`). There is intentionally no name-based heuristic
 *      — the spec is the single source of truth for what counts as a
 *      secret.
 *   2. Non-TTY + secret-shaped flag (`kind: "secret"`): try reading
 *      from piped stdin (e.g. `echo "$TOKEN" | cf ...`).  Only secrets
 *      take this path — for non-secret flags like `--title` piping
 *      doesn't fit the call shape, and pretending it does in the error
 *      message just confuses people.
 *   3. Non-TTY + non-secret, OR closed/empty stdin → throw a helpful
 *      error pointing at `--<flagName> <value>` or interactive mode.
 */
export async function promptForRequiredField(
	flagName: string,
	description: string,
	options?: {
		kind?: "text" | "secret";
		question?: string;
		validate?: (value: string) => string | undefined;
	}
): Promise<string> {
	const kind = options?.kind ?? "text";

	return prompt(
		description || options?.question || `Enter value for --${flagName}`,
		{
			kind,
			validate: (value) =>
				value ? options?.validate?.(value) : "Value cannot be empty",
			onNonInteractive: async () => {
				if (kind === "secret") {
					const piped = await readPipedStdin();
					if (piped.length > 0) {
						return piped;
					}
					throw new Error(
						`--${flagName} is required. Pipe the value via stdin, pass --${flagName} <value>, or run interactively.`
					);
				}
				throw new Error(
					`--${flagName} is required. Pass --${flagName} <value> or run interactively.`
				);
			},
		}
	);
}

/**
 * Prompt the user to pick one of a fixed set of choices.
 *
 * Used for generated body fields with `choices: [...]` (i.e. enum-typed
 * body params) when the user didn't pass `--<flag>` in interactive
 * mode. Same TTY/non-TTY behaviour as `promptForRequiredField`:
 * non-interactive contexts throw with the list of valid choices.
 */
export async function promptForRequiredEnumField(
	flagName: string,
	description: string,
	choices: readonly string[],
	choiceLabels: Readonly<Record<string, string>> = {}
): Promise<string> {
	const displayFlagName = sanitizeTerminalText(flagName);
	const fallbackQuestion = `Select value for --${displayFlagName}`;
	const message = sanitizeTerminalText(description || fallbackQuestion);

	return select(message, {
		choices: choices.map((choice) => {
			const ownLabel = Object.hasOwn(choiceLabels, choice)
				? choiceLabels[choice]
				: undefined;
			return {
				value: choice,
				title: sanitizeTerminalText(ownLabel ?? choice),
			};
		}),
		onNonInteractive: () => {
			const displayChoices = choices.map(sanitizeTerminalText);
			throw new Error(
				`--${displayFlagName} is required (one of: ${displayChoices.join(", ")}). Pass --${displayFlagName} <value> or run interactively.`
			);
		},
	});
}

/**
 * Prompt for a required boolean the caller must affirm.
 *
 * Distinct from {@link confirmDelete}, which guards an action cf is about
 * to take. This collects a *field value* the API requires to be `true` —
 * the acknowledgement idiom, where a schema declares
 * `{ type: "boolean", const: true }` with the text the user has to agree to.
 * Answering no returns `false` so the command can abort cleanly.
 * Non-interactive contexts throw and point at the flag.
 */
export async function promptForAcknowledgement(
	flagName: string,
	description: string
): Promise<boolean> {
	return confirmDialog(description || `Confirm --${flagName}`, {
		defaultValue: false,
		onNonInteractive: () => {
			throw new Error(
				`--${flagName} is required and must be true. Pass --${flagName} or run interactively.`
			);
		},
	});
}

interface ConfirmOptions {
	defaultValue?: boolean;
	fallbackValue?: boolean;
}

/** Wrangler-compatible confirmation for hand-written workflow commands. */
export async function confirm(
	text: string,
	{ defaultValue = true, fallbackValue = true }: ConfirmOptions = {}
): Promise<boolean> {
	return confirmDialog(text, {
		defaultValue,
		onNonInteractive: () => {
			process.stderr.write(
				`? ${text}\n  Using fallback value in non-interactive context: ${fallbackValue ? "yes" : "no"}\n`
			);
			return fallbackValue;
		},
	});
}

/**
 * Prompt for confirmation before a destructive operation.
 *
 * Resolution order:
 *   1. `opts.force === true` → skip prompt, return `true` (CI-friendly).
 *      This is the ONLY opt-out for destructive prompts. In particular,
 *      `--quiet` does NOT bypass confirmation — it only suppresses
 *      non-essential output. Bypassing confirmation requires an explicit
 *      `--force`, even in CI/scripting contexts.
 *   2. Non-interactive context (no TTY or CI env) → log a pseudo-prompt
 *      and throw `CliExit(1)` so scripts can distinguish an abort from success.
 *   3. Interactive TTY → show a clack.confirm prompt with the resource
 *      type and id. Default answer is "no" (safe default for deletes).
 *
 * An interactive decline closes the flow with `└ Aborted.` and returns
 * `false`; callers should skip the API call.
 */
export async function confirmDelete(
	opts: { force?: boolean; message?: string } = {}
): Promise<boolean> {
	if (opts.force === true) {
		return true;
	}

	// Forge supplies a per-op sentence via `x-forge-require-confirmation`
	// for ops whose destructiveness isn't obvious from the verb. Everything
	// else falls back to a generic warning — the command the user just typed
	// already names the resource, so the prompt doesn't repeat it.
	const question = opts.message
		? `${opts.message} Continue?`
		: "This permanently deletes the resource. Continue?";

	const approved = await confirmDialog(question, {
		defaultValue: false,
		onNonInteractive: () => {
			if (hasJsonErrorsFlag()) {
				throw new CliExit(1, {
					diagnostic: `${question} Aborted: pass --force to confirm in a non-interactive session.`,
				});
			}
			process.stderr.write(
				`${theme.warning("?")} ${question}\n` +
					`  ${theme.muted("(non-interactive; pass --force to confirm)")}\n` +
					"Aborted.\n"
			);
			throw new CliExit(1);
		},
	});
	if (!approved) {
		cancel("Aborted.", { output: process.stderr });
	}
	return approved;
}
