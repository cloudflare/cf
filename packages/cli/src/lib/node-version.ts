/**
 * Startup Node.js version gate, shared by the bin/cf shim and the test
 * that pins it to `engines.node` in packages/cli/package.json.
 *
 * Hard-fail only for an unparseable version or one below the lowest
 * caret floor. Versions at or above that floor but outside every range
 * only warn: releases such as 22.18.0 and 24.14.1 sit below the patched
 * floors in `engines.node` yet run cf fine (issue #684), so rejecting
 * them outright would regress working installs. Supported versions
 * produce no output at all.
 */

export const SUPPORTED_NODE_RANGES = "^22.23.0 || ^24.22.0 || ^26.12.0";

export type SupportedNodeRange = {
	major: number;
	minor: number;
	patch: number;
};

export type NodeVersionCheck =
	| { status: "ok" }
	| { status: "outOfRange"; warning: string }
	| { status: "unsupported"; error: string };

// Accepts only caret ranges joined by " || " — the exact shape
// engines.node uses. Deliberately strict: the sync test parses whatever
// engines.node declares, so an unexpected spec must throw rather than
// let bin/cf and engines drift apart silently.
export function parseSupportedNodeRanges(spec: string): SupportedNodeRange[] {
	return spec.split(" || ").map((range) => {
		const match = /^\^(\d+)\.(\d+)\.(\d+)$/.exec(range);
		if (!match) {
			throw new Error(
				`Unsupported engines.node spec "${spec}": expected caret ranges like "^22.23.0 || ^24.22.0"`
			);
		}
		return {
			major: Number(match[1]),
			minor: Number(match[2]),
			patch: Number(match[3]),
		};
	});
}

const SUPPORTED_FLOORS = parseSupportedNodeRanges(SUPPORTED_NODE_RANGES);
const MIN_SUPPORTED_MAJOR = Math.min(
	...SUPPORTED_FLOORS.map((floor) => floor.major)
);

// Caret containment: same major as the floor and at or above its
// minor/patch — ^X.Y.Z never covers major X+1.
function isWithinAnyRange(version: SupportedNodeRange): boolean {
	return SUPPORTED_FLOORS.some((floor) => {
		if (version.major !== floor.major) {
			return false;
		}
		return (
			version.minor > floor.minor ||
			(version.minor === floor.minor && version.patch >= floor.patch)
		);
	});
}

function unsupportedError(found: string): string {
	return (
		`cf requires Node.js ${SUPPORTED_NODE_RANGES}, but found ${found}. ` +
		"Please update your version of Node.js.\n\n" +
		"Consider using a Node.js version manager such as https://github.com/nvm-sh/nvm."
	);
}

export function checkNodeVersion(nodeVersion: string): NodeVersionCheck {
	// Prerelease/build suffixes are ignored for the comparison: a nightly
	// riding a supported floor behaves like that release.
	const match = /^(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$/.exec(nodeVersion);
	if (!match) {
		return {
			status: "unsupported",
			error: unsupportedError(`"${nodeVersion}"`),
		};
	}
	const version = {
		major: Number(match[1]),
		minor: Number(match[2]),
		patch: Number(match[3]),
	};
	if (version.major < MIN_SUPPORTED_MAJOR) {
		return {
			status: "unsupported",
			error: unsupportedError(`v${nodeVersion}`),
		};
	}
	if (!isWithinAnyRange(version)) {
		return {
			status: "outOfRange",
			warning: `cf: Node.js v${nodeVersion} is outside the supported range (${SUPPORTED_NODE_RANGES}); upgrade to a supported release.`,
		};
	}
	return { status: "ok" };
}
