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
import { dirname, join, sep } from "node:path";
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

export function getScriptPath(shell: Shell): string {
	return join(getCfConfigPath(), "completions", `cf.${EXTENSIONS[shell]}`);
}

/** The init script `cf complete <shell>` prints. */
export function renderScript(shell: Shell): string {
	// tab only prints scripts; its setup is synchronous, so capture the
	// console.log call it makes.
	const log = console.log;
	let script = "";
	console.log = (line: unknown) => {
		script += `${String(line)}\n`;
	};
	try {
		t.setup("cf", "cf", shell);
	} finally {
		console.log = log;
	}
	if (!script) {
		// Refreshing with an empty render would blank every installed script.
		throw new Error(`@bomb.sh/tab printed no ${shell} completion script`);
	}
	return script;
}

/**
 * How to load an installed script, quoted for that shell. rc lines check the
 * file exists, so a removed script (uninstalled, reset config, dotfiles synced
 * to another machine) does not print an error in every new shell.
 */
export function getLoadInstructions(
	shell: Shell,
	path: string
): LoadInstructions {
	switch (shell) {
		case "fish": {
			// fish autoloads completions on first use, so link the script
			// there rather than sourcing it at startup.
			const quoted = `'${path.replaceAll("\\", "\\\\").replaceAll("'", "\\'")}'`;
			const directory = "$__fish_config_dir/completions";
			return {
				command: `mkdir -p ${directory}; and ln -sf ${quoted} ${directory}/cf.fish`,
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

export function installScript(shell: Shell): string {
	const path = getScriptPath(shell);
	writeScript(path, renderScript(shell));
	return path;
}

/**
 * Rewrite installed scripts that differ from this cf's. A missing file was
 * never installed (or was removed on purpose), so it stays missing.
 */
export function refreshInstalledScripts(): void {
	for (const shell of SHELLS) {
		try {
			const path = getScriptPath(shell);
			const installed = readFileSync(path, "utf-8");
			const script = renderScript(shell);
			if (installed !== script) {
				writeScript(path, script);
			}
		} catch {
			// Not installed, or not writable: never disturb completion output.
		}
	}
}
