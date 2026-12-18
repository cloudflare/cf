import $catalog from "./catalog/index.js";
import $customdomains from "./custom-domains/index.js";
import $customproviders from "./custom-providers/index.js";
import $dynamicrouting from "./dynamic-routing/index.js";
import $gateways from "./gateways/index.js";
import $logs from "./logs/index.js";
import $modelaliases from "./model-aliases/index.js";
import $models from "./models/index.js";
import $policies from "./policies/index.js";
import $policydrafts from "./policy-drafts/index.js";
import type { CommonYargsOptions } from "#lib/cli-types.js";
/**
 * ai-gateway command
 * @generated from apis/overlays/ai-gateway.ts
 */
import type { CommandModule } from "yargs";

const command: CommandModule<CommonYargsOptions> = {
	command: "ai-gateway",
	describe:
		"Proxy, cache, rate-limit, and observe requests to AI providers — OpenAI, Anthropic, Workers AI, and more",

	builder: (yargs) => {
		return yargs
			.command($catalog)
			.command($customdomains)
			.command($customproviders)
			.command($dynamicrouting)
			.command($gateways)
			.command($logs)
			.command($modelaliases)
			.command($models)
			.command($policies)
			.command($policydrafts)
			.demandCommand(1, "Please specify a subcommand");
	},

	handler: () => {},
};

export default command;
