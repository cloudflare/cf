import { isCancel, wrapTextWithPrefix } from "@clack/core";
import * as clack from "@clack/prompts";
import { VERSION } from "../version.js";
import { CliExit } from "./cli-exit.js";
import {
	isAgenticOrNonInteractive,
	isNonInteractiveOrCI,
} from "./interactive.js";
import { openSession } from "./session.js";
import { terminalStatus } from "./terminal-status.js";
import { theme } from "./ui/theme.js";

type DialogDriver = Pick<
	typeof clack,
	"confirm" | "password" | "select" | "text"
>;
type NonInteractive<Value> = () => Value | Promise<Value>;

interface PromptOptions {
	kind?: "text" | "secret";
	defaultValue?: string;
	initialValue?: string;
	placeholder?: string;
	onNonInteractive: NonInteractive<string>;
	validate?: (value: string | undefined) => string | undefined;
	validateAnswer?: (
		value: string
	) => boolean | string | Promise<boolean | string>;
}

/**
 * Wraps a text prompt's message to the stderr terminal it draws on. clack
 * measures each frame against stdout, which has no width once redirected,
 * and of its prompts only select and confirm wrap their own message.
 */
function wrapPromptMessage(message: string): string {
	if (process.stdout.columns || !process.stderr.columns) {
		return message;
	}
	return wrapTextWithPrefix(
		process.stderr,
		message,
		`${theme.muted("│")}  `,
		""
	);
}

function unwrap<Value>(result: Value | typeof clack.CANCEL_SYMBOL): Value {
	if (isCancel(result)) {
		// OSC 7501 asks a cancelled program to report idle.
		terminalStatus.report({ state: "idle" });
		throw new CliExit(130, { cancelled: true });
	}
	return result;
}

export function createDialogs({
	driver = clack,
	isNonInteractive = () => isNonInteractiveOrCI(),
}: { driver?: DialogDriver; isNonInteractive?: () => boolean } = {}) {
	return {
		confirm: async (
			text: string,
			options: {
				defaultValue: boolean;
				onNonInteractive: NonInteractive<boolean>;
			}
		): Promise<boolean> => {
			if (isNonInteractive()) {
				return options.onNonInteractive();
			}
			openSession(VERSION);
			return unwrap<boolean>(
				await terminalStatus.during(
					{ state: "blocked", kind: "permission", message: text },
					() =>
						driver.confirm({
							message: text,
							initialValue: options.defaultValue,
							output: process.stderr,
						})
				)
			);
		},
		prompt: async (text: string, options: PromptOptions): Promise<string> => {
			if (isNonInteractive()) {
				return options.onNonInteractive();
			}
			openSession(VERSION);
			const sharedOptions = {
				message: wrapPromptMessage(text),
				validate: options.validate,
				output: process.stderr,
			};
			while (true) {
				const result = unwrap<string>(
					await terminalStatus.during(
						{ state: "blocked", kind: "question", message: text },
						() =>
							options.kind === "secret"
								? driver.password({ ...sharedOptions, mask: "•" })
								: driver.text({
										...sharedOptions,
										defaultValue: options.defaultValue,
										initialValue: options.initialValue,
										placeholder: options.placeholder,
									})
					)
				);
				const validation = await options.validateAnswer?.(result);
				if (validation === undefined || validation === true) {
					return result;
				}
				console.error(validation === false ? "Invalid value" : validation);
			}
		},
		select: async <Value extends string>(
			text: string,
			options: {
				choices: readonly {
					title: string;
					description?: string | undefined;
					value: Value;
				}[];
				defaultOption?: number | undefined;
				onNonInteractive: NonInteractive<NoInfer<Value>>;
			}
		): Promise<Value> => {
			if (options.choices.length === 0) {
				throw new Error("No choices are available for this prompt.");
			}
			if (isNonInteractive()) {
				return options.onNonInteractive();
			}
			openSession(VERSION);
			const result = await terminalStatus.during(
				{ state: "blocked", kind: "question", message: text },
				() =>
					driver.select<string>({
						message: text,
						options: options.choices.map((choice) => ({
							label: choice.title,
							value: choice.value,
							hint: choice.description,
						})),
						initialValue:
							options.defaultOption === undefined
								? undefined
								: options.choices[options.defaultOption]?.value,
						output: process.stderr,
					})
			);
			return unwrap<string>(result) as Value;
		},
	};
}

export const { confirm, prompt, select } = createDialogs();
export const automationSafeDialogs = createDialogs({
	isNonInteractive: () => isAgenticOrNonInteractive(),
});
