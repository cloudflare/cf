/**
 * Installed completion scripts: `cf complete <shell> --install` writes the
 * init script to a file the shell loads directly, so starting a shell never
 * spawns cf. The script is static (tab resolves commands at TAB time
 * through `cf complete -- <words…>`), so the only staleness is a tab upgrade
 * changing its template; TAB callbacks rewrite installed files to match.
 */

import {
	mkdirSync,
	readFileSync,
	renameSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { basename, dirname, join, sep } from "node:path";
import t from "@bomb.sh/tab";
import { getCfConfigPath } from "@cloudflare/workers-auth/cf";

export const SHELLS = ["bash", "zsh", "fish", "powershell"] as const;
export type Shell = (typeof SHELLS)[number];

const EXTENSIONS: Record<Shell, string> = {
	bash: "bash",
	fish: "fish",
	powershell: "ps1",
	zsh: "zsh",
};

interface LoadInstructions {
	command: string;
	message: string;
}

/** The names the CLI is installed under; both are fully supported. */
export const EXECUTABLES = ["cf", "cloudflare"] as const;
export type Executable = (typeof EXECUTABLES)[number];

/**
 * The name the user ran. `cloudflare` is the same CLI for machines where
 * another `cf` is on PATH, so a script must register and call back the name
 * in use, never touch the other one. The two names have separate bin files
 * (`bin/cf`, `bin/cloudflare`), which links and shims run by path, so
 * `process.argv[1]` says which. `complete <shell>` never delegates to a
 * project-local cf, so the name can't be lost on the way.
 */
export function getExecutableName(): Executable {
	return basename(process.argv[1] ?? "") === "cloudflare" ? "cloudflare" : "cf";
}

export function getScriptPath(
	shell: Shell,
	executable: Executable = getExecutableName()
): string {
	return join(
		getCfConfigPath(),
		"completions",
		`${executable}.${EXTENSIONS[shell]}`
	);
}

/** The init script `cf complete <shell>` prints for the executable in use. */
export function renderScript(
	shell: Shell,
	executable: Executable = getExecutableName()
): string {
	// tab only prints scripts; its setup is synchronous, so capture the
	// console.log call it makes.
	const log = console.log;
	let script = "";
	console.log = (line: unknown) => {
		script += `${String(line)}\n`;
	};
	try {
		t.setup(executable, executable, shell);
	} finally {
		console.log = log;
	}
	if (!script) {
		// Refreshing with an empty render would blank every installed script.
		throw new Error(`@bomb.sh/tab printed no ${shell} completion script`);
	}
	return shell === "bash" ? allowSharedBashConstants(script) : script;
}

/**
 * tab's Bash script declares the same read-only `ShellCompDirective*`
 * constants whatever the command is called, so sourcing the `cf` and
 * `cloudflare` scripts in one shell would fail on the second (and stop it
 * under `set -e`). Declare each constant only when it is not set yet.
 */
function allowSharedBashConstants(script: string): string {
	return script.replaceAll(
		/^readonly (ShellCompDirective\w+)=(\d+)$/gm,
		(_, name: string, value: string) =>
			`if [ -z "\${${name}+x}" ]; then readonly ${name}=${value}; fi`
	);
}

/**
 * How to load an installed script, quoted for that shell. rc lines check the
 * file exists, so a removed script (uninstalled, reset config, dotfiles synced
 * to another machine) does not print an error in every new shell.
 */
export function getLoadInstructions(
	shell: Shell,
	path: string,
	executable: Executable = getExecutableName()
): LoadInstructions {
	switch (shell) {
		case "fish": {
			// fish autoloads completions on first use, so link the script
			// there rather than sourcing it at startup.
			const quoted = `'${path.replaceAll("\\", "\\\\").replaceAll("'", "\\'")}'`;
			const directory = "$__fish_config_dir/completions";
			return {
				command: `mkdir -p ${directory}; and ln -sf ${quoted} ${directory}/${executable}.fish`,
				message:
					"Run this in fish to link it into fish's completions directory:",
			};
		}
		case "powershell": {
			const quoted = `'${path.replaceAll("'", "''")}'`;
			return {
				command: `if (Test-Path ${quoted}) { . ${quoted} }`,
				message: "Add this line to $PROFILE, then restart your shell:",
			};
		}
		default: {
			// bash and zsh on Windows run under MSYS2 or Cygwin, which accept
			// `C:/…`; forward slashes avoid relying on how each reads `\`.
			const quoted = `'${path.replaceAll(sep, "/").replaceAll("'", "'\\''")}'`;
			return {
				command: `if [ -f ${quoted} ]; then source ${quoted}; fi`,
				message: `Add this line to ${shell === "zsh" ? "~/.zshrc" : "~/.bashrc"}, then restart your shell:`,
			};
		}
	}
}

// Rename over the old file so a shell starting mid-write, or a crash, never
// sources a truncated script.
function writeScript(path: string, script: string): void {
	mkdirSync(dirname(path), { recursive: true });
	const tempPath = `${path}.${process.pid}.tmp`;
	try {
		writeFileSync(tempPath, script, "utf-8");
		renameSync(tempPath, path);
	} catch (error) {
		// Each TAB callback has a new pid, so a failing target would
		// otherwise collect a temp file per press.
		rmSync(tempPath, { force: true });
		throw error;
	}
}

export function installScript(
	shell: Shell,
	executable: Executable = getExecutableName()
): string {
	const path = getScriptPath(shell, executable);
	writeScript(path, renderScript(shell, executable));
	return path;
}

/**
 * Rewrite installed scripts that differ from this cf's. A missing file was
 * never installed (or was removed on purpose), so it stays missing.
 */
export function refreshInstalledScripts(): void {
	for (const shell of SHELLS) {
		for (const executable of EXECUTABLES) {
			try {
				const path = getScriptPath(shell, executable);
				const installed = readFileSync(path, "utf-8");
				const script = renderScript(shell, executable);
				if (installed !== script) {
					writeScript(path, script);
				}
			} catch {
				// Not installed, or not writable: never disturb completion output.
			}
		}
	}
}
