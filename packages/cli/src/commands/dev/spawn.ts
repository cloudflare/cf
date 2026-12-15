/**
 * Run a Cloudflare delegate as a subprocess.
 * Dev inherits the terminal; builds route stdout to stderr. Both preserve
 * the child's exit code and termination signal.
 */
import { constants } from "node:os";
import { x } from "tinyexec";
import type { CommandOutputOptions } from "../../lib/autoconfig.js";
import type { DiscoveredImpl } from "./discover.js";

export interface SpawnResult {
	exitCode: number;
	signal?: NodeJS.Signals;
}

interface SpawnOptions extends CommandOutputOptions {
	env?: Readonly<NodeJS.ProcessEnv>;
}

export function shouldRelaySignal(
	signal: NodeJS.Signals,
	platform: NodeJS.Platform = process.platform
): boolean {
	return platform !== "win32" || signal !== "SIGINT";
}

// Keep the termination cause separate from the numeric exit code. A delegate
// may handle a forwarded signal and exit 0, while a signal-killed delegate may
// have no exit code at all; retaining both lets telemetry distinguish those
// cancellation paths from ordinary failures without guessing from a number.
export function normalizeSpawnExit(
	code: number | null,
	signal: NodeJS.Signals | null,
	forwardedSignal?: NodeJS.Signals
): SpawnResult {
	const terminationSignal = signal ?? forwardedSignal ?? undefined;
	const exitCode =
		code ??
		(terminationSignal ? 128 + (constants.signals[terminationSignal] ?? 1) : 1);
	return {
		exitCode,
		...(terminationSignal ? { signal: terminationSignal } : {}),
	};
}

/**
 * Spawn the implementation and wait for it to exit.
 *
 * Returns the impl's exit code and, when known, the signal that ended it. The
 * signal is retained separately so callers do not need to infer cancellation
 * from platform-specific exit codes. A null exit code without a signal maps to
 * 1 so cf still exits non-zero.
 *
 * Argv is forwarded verbatim after the `dev` subcommand token.
 * Everything from the user's original `cf dev …` invocation flows
 * through here untouched, including unknown flags that yargs would
 * normally reject — see the `parserConfiguration` setup in `index.ts`
 * for how that's achieved.
 */
export async function spawnImpl(
	discovered: DiscoveredImpl,
	verb: string,
	argv: string[],
	options: SpawnOptions = {}
): Promise<SpawnResult> {
	const output = options.output ?? "stderr";
	const binary = discovered.binary;
	if (!binary) {
		// Caller (commands/dev/index.ts) checks this before calling, but
		// we keep the guard here so the function is safe to call without
		// re-deriving the precondition.
		const commands = discovered.impl.installCommands.map(
			(command) => `\`${command}\``
		);
		throw new Error(
			`Cannot spawn ${discovered.impl.pkg}: binary not found.\n` +
				`Try: ${new Intl.ListFormat("en", { type: "disjunction" }).format(commands)}`
		);
	}

	// tinyexec resolves delegate shebangs on Windows, including extensionless
	// entrypoints that native spawn cannot execute directly.
	const invocation = delegateInvocation(binary, [verb, ...argv]);
	const child = x(invocation.command, invocation.args, {
		// Delegates should see the user's PATH without extra local binaries.
		nodePath: false,
		nodeOptions: {
			// Inherited stdin/stderr keep the Windows console attached even
			// with tinyexec's windowsHide default, so console Ctrl+C still works.
			// Dev inherits stdout so the implementation owns the terminal. A
			// one-shot command routes build output to stderr, keeping stdout
			// for its own output, or suppresses it under --quiet.
			stdio: [
				"inherit",
				output === "inherit"
					? "inherit"
					: output === "silent"
						? "ignore"
						: process.stderr,
				"inherit",
			],
			// Pass cwd through implicitly via process.cwd(); the impl reads
			// its own config from there. The impl also needs the user's full
			// environment (PATH, NODE_OPTIONS, virtualenv markers, etc.), so
			// we don't whitelist. We also append
			// `--no-deprecation` to NODE_OPTIONS so transitive userland
			// `punycode` deprecation warnings don't leak into the impl's
			// terminal output. The impls themselves can't easily suppress
			// these (the warning fires before user code runs); the parent
			// is the right place to set the env flag. Other deprecation
			// warnings the user might actually want to see are sacrificed
			// here in exchange for clean dev-server output.
			env: implEnvironment(options.env),
		},
	});

	// SIGINT / SIGTERM forwarding. Node delivers signals to cf; we
	// relay to the child and let the child decide whether to clean up
	// or exit. We do NOT also exit cf early — we wait on the child's
	// exit so cf's own exit code matches the impl's, per spec.
	let forwardedSignal: NodeJS.Signals | undefined;
	const forward = (sig: NodeJS.Signals) => {
		forwardedSignal ??= sig;
		// Windows broadcasts Ctrl+C to every process sharing the console.
		// child.kill("SIGINT") there would forcefully terminate the delegate
		// before its own Ctrl+C handler can finish graceful shutdown.
		if (!shouldRelaySignal(sig)) {
			return;
		}
		// Termination is best-effort if the child has already exited.
		child.kill(sig);
	};
	const onSigInt = () => forward("SIGINT");
	const onSigTerm = () => forward("SIGTERM");
	process.on("SIGINT", onSigInt);
	process.on("SIGTERM", onSigTerm);

	try {
		const result = await child;
		return normalizeSpawnExit(
			result.exitCode ?? null,
			child.process?.signalCode ?? null,
			forwardedSignal
		);
	} finally {
		process.off("SIGINT", onSigInt);
		process.off("SIGTERM", onSigTerm);
	}
}

/**
 * Choose how to run the delegate. Yarn's PnP linker keeps a package inside its
 * cache zip, which can't be executed as a file, so a delegate there runs under
 * the current Node instead: only the PnP runtime can read the zip.
 */
export function delegateInvocation(
	binary: string,
	argv: readonly string[]
): { command: string; args: string[] } {
	if (!/\.zip[\\/]/.test(binary)) {
		return { command: binary, args: [...argv] };
	}
	return { command: process.execPath, args: [binary, ...argv] };
}

function implEnvironment(
	overrides: Readonly<NodeJS.ProcessEnv> = {}
): NodeJS.ProcessEnv {
	return {
		...appendNodeOption(process.env, "--no-deprecation"),
		...overrides,
	};
}

/**
 * Return a copy of `env` with `flag` appended to NODE_OPTIONS.
 *
 * NODE_OPTIONS is a space-separated list of Node CLI flags applied to
 * any Node process started with that env. We append rather than
 * replace so the user's existing settings (e.g. `--max-old-space-size`)
 * survive. Idempotent: if `flag` is already present, returns the env
 * unchanged.
 */
function appendNodeOption(
	env: NodeJS.ProcessEnv,
	flag: string
): NodeJS.ProcessEnv {
	const existing = env.NODE_OPTIONS ?? "";
	if (existing.split(/\s+/).includes(flag)) {
		return env;
	}
	return {
		...env,
		NODE_OPTIONS: existing ? `${existing} ${flag}` : flag,
	};
}
