/**
 * Detect `--quiet` / `-q` directly from argv, before yargs has parsed.
 */
export function hasQuietFlag(argv: string[] = process.argv.slice(2)): boolean {
	return hasBooleanFlag(argv, "quiet", "-q");
}

export function hasJsonErrorsFlag(
	argv: string[] = process.argv.slice(2)
): boolean {
	return hasBooleanFlag(argv, "json-errors");
}

function hasBooleanFlag(argv: string[], name: string, alias?: string): boolean {
	const option = `--${name}`;
	let enabled = false;

	for (const [index, arg] of argv.entries()) {
		if (arg === "--") {
			break;
		}
		if (
			arg === `${option}=false` ||
			(alias && arg === `${alias}=false`) ||
			arg === `--no-${name}`
		) {
			enabled = false;
			continue;
		}

		if (arg === `${option}=true` || (alias && arg === `${alias}=true`)) {
			enabled = true;
			continue;
		}

		if (arg === option || arg === alias) {
			enabled = argv[index + 1] !== "false";
		}
	}

	return enabled;
}
