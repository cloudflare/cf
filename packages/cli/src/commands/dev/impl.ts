import satisfies from "semver/functions/satisfies.js";
import { CliExit } from "../../lib/cli-exit.js";
import { errorBlock, theme } from "../../lib/ui/index.js";
import { GUIDE_WIDTH } from "../../lib/ui/log.js";
import { discoverImpls, type DiscoveredImpl } from "./discover.js";
import { KNOWN_IMPLS, type KnownImpl } from "./known-impls.js";

export function resolveProjectImpl(
	cwd: string,
	nodeModulesPaths?: readonly string[]
): DiscoveredImpl {
	const discovered = discoverImpls(cwd, nodeModulesPaths);

	if (discovered.length > 1) {
		throw multipleImplsError(discovered);
	}

	const [picked] = discovered;
	if (!picked) {
		throw noImplError(cwd);
	}

	if (!picked.binary) {
		throw notInstalledError(picked);
	}
	if (
		picked.impl.versionConstraint !== undefined &&
		!isVersionCompatible(
			picked.installedVersion,
			picked.impl.versionConstraint.range
		)
	) {
		throw incompatibleVersionError(picked);
	}

	return picked;
}

function isVersionCompatible(
	installed: string | undefined,
	range: string
): boolean {
	return (
		installed !== undefined &&
		satisfies(installed, range, { includePrerelease: true })
	);
}

function incompatibleVersionError(d: DiscoveredImpl): CliExit {
	return installError(
		`${d.impl.pkg}@${d.installedVersion ?? "unknown"} is installed, but it is not compatible with cf's local runtime.`,
		requiredVersionMessage(d),
		d.impl
	);
}

function requiredVersionMessage(d: DiscoveredImpl): string {
	const requirement =
		d.impl.versionConstraint?.display ?? "a compatible version";
	return `cf requires ${requirement} for cf dev, cf build, cf deploy, and cf previews deploy.`;
}

function noImplError(cwd: string): CliExit {
	return projectImplError(
		`No Cloudflare dev server is installed in ${cwd}.`,
		"Checked package.json.",
		() => [
			"\nInstall one of these:",
			`\n${theme.bold("@cloudflare/vite-plugin")}  ${theme.muted("Vite-based dev server (recommended for JavaScript/TypeScript)")}\n` +
				`${" ".repeat(GUIDE_WIDTH)}${theme.code("npm install --save-dev @cloudflare/vite-plugin@^2.0.0 vite")}`,
			...KNOWN_IMPLS.flatMap((impl) => [
				`\n${theme.bold(impl.pkg)}  ${theme.muted(impl.description)}`,
				...installCommands(impl),
			]),
		]
	);
}

function multipleImplsError(discovered: DiscoveredImpl[]): CliExit {
	return projectImplError(
		"Multiple Cloudflare dev-server implementations are configured.",
		[
			...discovered.map((d) => `${d.impl.pkg} (${d.manifestPath})`),
			"",
			"A project can only use one dev-server. Remove all but one from your project's manifest and try again.",
		].join("\n")
	);
}

function notInstalledError(d: DiscoveredImpl): CliExit {
	if (d.needsPnpRuntime) {
		return projectImplError(
			`${d.impl.pkg} is declared in ${d.manifestPath} but this project's packages are only readable through Yarn.`,
			"This project uses Yarn's Plug'n'Play linker. Install cf in this project (`yarn add -D cf`) and run it through Yarn, such as `yarn cf dev`, so Yarn's runtime can find and load Wrangler."
		);
	}
	if (d.installed && d.impl.versionConstraint) {
		return installError(
			`${d.impl.pkg} is declared in ${d.manifestPath}, but this installation does not include the cf delegate.`,
			requiredVersionMessage(d),
			d.impl
		);
	}
	return installError(
		`${d.impl.pkg} is declared in ${d.manifestPath} but is not installed.`,
		undefined,
		d.impl
	);
}

function installError(
	message: string,
	details: string | undefined,
	impl: KnownImpl
): CliExit {
	return projectImplError(message, details, () => [
		"\nTry:",
		...installCommands(impl),
	]);
}

function projectImplError(
	message: string,
	details: string | undefined,
	formatHints?: () => string[]
): CliExit {
	return new CliExit(1, {
		diagnostic: details === undefined ? message : `${message}\n${details}`,
		formatDiagnostic: () =>
			[errorBlock(message, details), ...(formatHints?.() ?? [])].join("\n"),
	});
}

/** Each command on its own line, outside the frame, so it copies cleanly. */
function installCommands(impl: KnownImpl): string[] {
	return impl.installCommands.map(
		(command) => `${" ".repeat(GUIDE_WIDTH)}${theme.code(command)}`
	);
}
