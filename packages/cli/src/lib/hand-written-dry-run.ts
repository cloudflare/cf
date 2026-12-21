import { CliExit } from "./cli-exit.js";
import { commandOptions } from "./file-options.js";
import type { HandWrittenDryRunStrategy } from "../commands/hand-written.js";
import type { Argv, CommandModule } from "yargs";

export type { HandWrittenDryRunStrategy } from "../commands/hand-written.js";

/**
 * All hand-written commands advertise --dry-run. Commands with their own
 * preview implementation keep control of the flag; the others stop after
 * yargs has parsed and validated their arguments, before their handler runs.
 *
 * A generic preview deliberately omits argument values. Some hand-written
 * commands accept tokens, secrets, URLs, or arbitrary process arguments.
 */
export function withHandWrittenDryRun<T, U>(
	command: CommandModule<T, U>,
	strategy: HandWrittenDryRunStrategy
): CommandModule<T, U> {
	return {
		...command,
		builder: (yargs) => {
			const withDryRun = commandOptions(yargs, {
				"dry-run": {
					type: "boolean",
					default: false,
					global: true,
					description:
						"Parse arguments and show the command without executing it",
				},
			});
			if (strategy === "preview") {
				withDryRun.middleware((argv) => {
					if (argv["dry-run"] !== true || argv.help) {
						return;
					}
					console.log(
						JSON.stringify(
							{
								command: `cf ${argv._.map(String).join(" ")}`,
								dryRun: true,
								executed: false,
								validated: "arguments only",
							},
							null,
							2
						)
					);
					throw new CliExit(0);
				});
			}

			const builder = command.builder;
			if (typeof builder === "function") {
				return builder(yargs) as Argv<U>;
			}
			if (builder !== undefined) {
				return commandOptions(withDryRun, builder) as unknown as Argv<U>;
			}
			return withDryRun as Argv<U>;
		},
	};
}
