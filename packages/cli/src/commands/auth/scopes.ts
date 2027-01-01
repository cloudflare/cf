import { getAuthFromEnv } from "@cloudflare/workers-auth";
import { detectAgentContext } from "../../lib/agent-context.js";
import { isNonInteractiveOrCI } from "../../lib/interactive.js";
import {
	getActiveProfile,
	readAuthCredentials,
} from "../../lib/oauth/index.js";
import { formatOutput } from "../../lib/output.js";
import { describeSchemaFailure } from "../../lib/schema-cache.js";
import { theme } from "../../lib/ui/index.js";
import { log } from "../../lib/ui/log.js";
import { loadScopeCatalogue } from "./scope-catalogue.js";
import {
	areaTitles,
	availableScopes,
	formatAvailableScopes,
	formatScopeGroups,
	formatScopeSummary,
	hasProductScopes,
	matchesArea,
} from "./scope-groups.js";
import type { CommonYargsOptions } from "../../lib/cli-types.js";
import type { ScopeCatalogue } from "./scope-catalogue.js";
import type { ArgumentsCamelCase, Argv, CommandModule } from "yargs";
import { commandOptions } from "#lib/file-options.js";

// `cf auth login` only re-authenticates the default profile.
function reloginCommand(force: boolean): string {
	const profile = getActiveProfile();
	if (profile !== "default") {
		return `cf auth create ${profile}`;
	}
	return force ? "cf auth login --force" : "cf auth login";
}

// OAuth profiles need different recovery advice from API tokens.
function describeCatalogueFailure(err: unknown): string {
	const status = (err as { statusCode?: number } | null)?.statusCode;
	if (status === 401 || status === 403) {
		return `your login was rejected; run ${theme.code(reloginCommand(true))} to log in again`;
	}
	return describeSchemaFailure(err);
}

function hasMatchingArea(catalogue: ScopeCatalogue, product: string): boolean {
	return areaTitles(catalogue).some((area) => matchesArea(area, product));
}

interface ScopesArgs extends Pick<
	CommonYargsOptions,
	"temporary-account" | "event-code"
> {
	product?: string;
	all?: boolean;
	available?: boolean;
	filter?: string;
	json?: boolean;
}

function printAvailable(
	rows: ReturnType<typeof availableScopes>,
	json = isNonInteractiveOrCI(process.stdout) || detectAgentContext().isAgentic
): void {
	if (json) {
		formatOutput(rows, { highlight: false });
	} else {
		console.log(formatAvailableScopes(rows));
		if (rows.some(({ granted }) => granted === false)) {
			log.info(
				`${theme.code(`${reloginCommand(false)} --scopes`)} replaces your current grants. Include every scope you want to keep.`
			);
		}
	}
}

const scopesCommand: CommandModule<object, ScopesArgs> = {
	command: "scopes [product]",
	describe: "Show granted or available OAuth scopes",

	builder: (yargs: Argv): Argv<ScopesArgs> => {
		return commandOptions(
			yargs.positional("product", {
				type: "string",
				description:
					"Show scopes in product areas matching this name, such as dns or developer",
			}),
			{
				all: {
					type: "boolean",
					description: "Show every granted permission, grouped by product",
					default: false,
				},
				available: {
					type: "boolean",
					description:
						"List the OAuth scopes cf can request and whether the current login grants each one",
					default: false,
				},
				filter: {
					type: "string",
					description: "Show scopes whose ID contains this term",
				},
				json: {
					type: "boolean",
					description:
						"With --available, show JSON (default for CI, non-interactive runs and agents; use --no-json for a table)",
				},
			}
		) as Argv<ScopesArgs>;
	},

	handler: async (argv: ArgumentsCamelCase<ScopesArgs>): Promise<void> => {
		if (argv["temporary-account"] || argv["event-code"] !== undefined) {
			throw new Error(
				"--temporary-account and --event-code are not supported by cf auth scopes."
			);
		}
		if (argv.json !== undefined && !argv.available) {
			throw new Error(
				`${argv.json ? "--json" : "--no-json"} requires --available for cf auth scopes.`
			);
		}

		const hasToken =
			getAuthFromEnv({ allowGlobalAuthKey: false }) !== undefined;
		const credentials = hasToken ? undefined : readAuthCredentials();
		const scopes =
			credentials?.oauth_token === undefined ? undefined : credentials.scopes;
		if (hasToken) {
			const tokenVariable = process.env.CLOUDFLARE_API_TOKEN
				? "CLOUDFLARE_API_TOKEN"
				: "CF_API_TOKEN";
			log.warn(
				argv.available
					? `Using ${theme.code(tokenVariable)}. OAuth grants do not apply.`
					: `${theme.code("CLOUDFLARE_API_TOKEN")} is set, so its own permissions apply rather than OAuth scopes.`
			);
		} else if (credentials?.oauth_token === undefined) {
			log.info(
				`Not logged in. Run ${theme.code(reloginCommand(false))} to log in.`
			);
		} else if (!scopes) {
			log.info(
				`This login didn't record its scopes. Run ${theme.code(reloginCommand(true))} to log in again.`
			);
		}

		const getCatalogue = () =>
			loadScopeCatalogue(async () => {
				if (credentials?.oauth_token === undefined && !hasToken) {
					throw new Error("Not logged in");
				}
				const { createCommandClient } = await import("../../lib/auth.js");
				return createCommandClient(argv);
			});
		const { product, filter, json } = argv;
		if (argv.available) {
			if (product === undefined) {
				return printAvailable(availableScopes(scopes, filter), json);
			}
			const search = theme.code(
				`cf auth scopes --available --filter ${product}`
			);
			const catalogue = await getCatalogue().catch((cause: unknown) => {
				const reason = hasToken
					? describeSchemaFailure(cause)
					: describeCatalogueFailure(cause);
				throw new Error(
					`Cannot filter by product without the scope catalogue (${reason}). Run ${search} to search scope IDs instead.`,
					{ cause }
				);
			});
			if (!hasMatchingArea(catalogue, product)) {
				throw new Error(
					`No product area matches "${product}". Run ${search} to search scope IDs instead.`
				);
			}
			return printAvailable(
				availableScopes(scopes, filter, { product, catalogue }),
				json
			);
		}
		if (!scopes) {
			return;
		}
		if (!hasProductScopes(scopes)) {
			log.info(
				`No product scopes granted. Run ${theme.code(reloginCommand(true))} to log in with the default scopes.`
			);
			return;
		}

		let catalogue: ScopeCatalogue;
		try {
			catalogue = await getCatalogue();
		} catch (err) {
			log.warn(
				`Couldn't load Cloudflare's scope catalogue (${describeCatalogueFailure(err)}), so scopes are listed without product groups.`
			);
			console.log(scopes.join("\n"));
			return;
		}

		if (product === undefined && !argv.all && filter === undefined) {
			console.log(formatScopeSummary(scopes, catalogue));
			log.info(
				`Run ${theme.code("cf auth scopes <product>")} to see a product's permissions, or ${theme.code("cf auth scopes --all")} for every granted product.`
			);
			return;
		}

		if (product !== undefined && !hasMatchingArea(catalogue, product)) {
			log.info(
				`No product area matches "${product}". Run ${theme.code(`cf auth scopes --filter ${product}`)} to search scope names instead.`
			);
			return;
		}

		console.log(
			formatScopeGroups(scopes, catalogue, { product, filter }) ||
				theme.muted("No granted scopes match.")
		);
	},
};

export default scopesCommand;
