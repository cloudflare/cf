import {
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import t from "@bomb.sh/tab";
import { getCfConfigPath } from "@cloudflare/workers-auth/cf";
import { runInTempDir } from "@cloudflare/workers-utils/test-helpers";
import {
	afterEach,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vite-plus/test";
import {
	SHELLS,
	getLoadInstructions,
	getScriptPath,
	installScript,
	refreshInstalledScripts,
	renderScript,
} from "../../commands/completions/install.js";
import { captureOutput } from "../helpers/capture-output.js";
import { runCf } from "../helpers/run-cf.js";

// Lines each shell's script uses to register cf's completions, independent of
// how renderScript captures tab's output.
const REGISTRATIONS = {
	bash: "complete -F __cf_complete cf",
	fish: "complete -c cf -e",
	powershell: "Register-ArgumentCompleter -CommandName 'cf'",
	zsh: "compdef _cf cf",
} satisfies Record<(typeof SHELLS)[number], string>;

function printedScript(shell: (typeof SHELLS)[number]): string {
	const lines: string[] = [];
	const spy = vi.spyOn(console, "log").mockImplementation((line) => {
		lines.push(`${String(line)}\n`);
	});
	t.setup("cf", "cf", shell);
	spy.mockRestore();
	return lines.join("");
}

describe("installed completion scripts", () => {
	runInTempDir();

	it.each(SHELLS)("renders the %s script cf complete prints", (shell) => {
		const log = console.log;
		expect(renderScript(shell)).toBe(printedScript(shell));
		expect(console.log).toBe(log);
		expect(renderScript(shell)).toContain(REGISTRATIONS[shell]);
	});

	it("keeps installed scripts when tab prints nothing", () => {
		const path = installScript("zsh");
		const installed = readFileSync(path, "utf-8");
		vi.spyOn(t, "setup").mockImplementation(() => {});

		expect(() => renderScript("zsh")).toThrow("printed no zsh");
		refreshInstalledScripts();

		expect(readFileSync(path, "utf-8")).toBe(installed);
		vi.restoreAllMocks();
	});

	it("installs scripts under cf's config directory", () => {
		const path = installScript("zsh");

		expect(path).toBe(join(getCfConfigPath(), "completions", "cf.zsh"));
		expect(readFileSync(path, "utf-8")).toBe(renderScript("zsh"));
		expect(getScriptPath("powershell")).toBe(
			join(getCfConfigPath(), "completions", "cf.ps1")
		);
	});

	it("refreshes stale installed scripts and leaves others uninstalled", () => {
		const path = installScript("bash");
		writeFileSync(path, "stale\n");

		refreshInstalledScripts();

		expect(readFileSync(path, "utf-8")).toBe(renderScript("bash"));
		for (const shell of ["zsh", "fish", "powershell"] as const) {
			expect(existsSync(getScriptPath(shell))).toBe(false);
		}
	});

	it("removes the temp file when a write fails", () => {
		const path = getScriptPath("zsh");
		mkdirSync(path, { recursive: true });

		expect(() => installScript("zsh")).toThrow();
		expect(readdirSync(dirname(path))).toEqual(["cf.zsh"]);
	});

	it.runIf(process.platform === "win32")(
		"uses forward slashes in bash and zsh rc lines on Windows",
		() => {
			expect(
				getLoadInstructions("bash", "C:\\Users\\me\\cf.bash").command
			).toBe(
				"if [ -f 'C:/Users/me/cf.bash' ]; then source 'C:/Users/me/cf.bash'; fi"
			);
		}
	);

	it("guards the rc line on the file existing, quoted for each shell", () => {
		const path = "/home/o'brien/cf.sh";
		const posix = "'/home/o'\\''brien/cf.sh'";

		expect(getLoadInstructions("zsh", path)).toEqual({
			command: `if [ -f ${posix} ]; then source ${posix}; fi`,
			message: "Add this line to ~/.zshrc, then restart your shell:",
		});
		expect(getLoadInstructions("bash", path).command).toBe(
			`if [ -f ${posix} ]; then source ${posix}; fi`
		);
		expect(
			getLoadInstructions("powershell", "C:\\o'brien\\cf.ps1").command
		).toBe(
			"if (Test-Path 'C:\\o''brien\\cf.ps1') { . 'C:\\o''brien\\cf.ps1' }"
		);
	});

	it("links fish scripts into fish's autoloaded completions", () => {
		expect(getLoadInstructions("fish", "C:\\o'brien\\cf.fish").command).toBe(
			"mkdir -p $__fish_config_dir/completions; and ln -sf 'C:\\\\o\\'brien\\\\cf.fish' $__fish_config_dir/completions/cf.fish"
		);
	});
});

describe("cf complete --install", () => {
	runInTempDir();
	let output: ReturnType<typeof captureOutput>;

	beforeEach(() => {
		output = captureOutput();
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("writes the script and prints its path", async () => {
		await runCf(["complete", "zsh", "--install"]);

		const path = getScriptPath("zsh");
		expect(output.stdout()).toBe(path);
		expect(readFileSync(path, "utf-8")).toBe(renderScript("zsh"));
		expect(output.stderr()).toContain(getLoadInstructions("zsh", path).command);
	});

	it.each(SHELLS)(
		"still prints the %s script without --install",
		async (shell) => {
			await runCf(["complete", shell]);

			expect(output.stdout()).toContain(REGISTRATIONS[shell]);
			expect(`${output.stdout()}\n`).toBe(renderScript(shell));
			expect(existsSync(getScriptPath(shell))).toBe(false);
		}
	);

	it("refreshes installed scripts on TAB callbacks", async () => {
		const path = installScript("zsh");
		writeFileSync(path, "stale\n");

		await runCf(["complete", "--", "dn"]);

		expect(readFileSync(path, "utf-8")).toBe(renderScript("zsh"));
		expect(output.stdout()).toContain("dns");
	});
});
