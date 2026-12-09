import { log } from "../../lib/ui/log.js";
import {
	durableObjectsCodeUpdateMaxDelayDescription,
	durableObjectsCodeUpdateModeDescription,
	durableObjectsCodeUpdateModes,
} from "./durable-objects-code-update.js";
import { forceDescription } from "./force-description.js";
import { runUpload, sharedUploadBuilder } from "./shared.js";
import {
	prepareStaticAssetsBuildOutput,
	staticAssetsDirectoryOption,
} from "./static-assets.js";
import type { CommonYargsOptions, InferArgs } from "../../lib/cli-types.js";
import type { Argv, CommandModule } from "yargs";

function builder(yargs: Argv<CommonYargsOptions>) {
	return sharedUploadBuilder(yargs)
		.positional("directory", staticAssetsDirectoryOption)
		.option("provision", {
			type: "boolean",
			description:
				"Automatically provision resources for bindings that need them",
			default: true,
		})
		.option("force", {
			type: "boolean",
			alias: "f",
			description: forceDescription,
			default: false,
		})
		.option("dispatch-namespace", {
			type: "string",
			description:
				"Name of a dispatch namespace to deploy the Worker to (Workers for Platforms)",
			requiresArg: true,
		})
		.option("containers-rollout", {
			description:
				"Rollout strategy for Container changes. Immediate rolls out to all instances in one step; none leaves deployed Containers unchanged.",
			choices: ["immediate", "gradual", "none"] as const,
		})
		.option("durable-objects-code-update-mode", {
			description: durableObjectsCodeUpdateModeDescription,
			choices: durableObjectsCodeUpdateModes,
			requiresArg: true,
		})
		.option("durable-objects-code-update-max-delay", {
			type: "number",
			description: durableObjectsCodeUpdateMaxDelayDescription,
			requiresArg: true,
		})
		.check((argv) => {
			const maxDelay = argv["durable-objects-code-update-max-delay"];
			if (maxDelay === undefined) {
				return true;
			}
			if (argv["durable-objects-code-update-mode"] !== "deferred") {
				throw new Error(
					"--durable-objects-code-update-max-delay requires --durable-objects-code-update-mode deferred"
				);
			}
			// yargs parses non-numeric input as NaN, which JSON sends as null:
			// the API would accept that and silently apply its default delay.
			// The API enforces the allowed range itself.
			if (!Number.isFinite(maxDelay)) {
				throw new Error(
					`--durable-objects-code-update-max-delay must be a number, but got ${maxDelay}`
				);
			}
			return true;
		});
}

export type DeployArgs = InferArgs<typeof builder>;

const deployCommand: CommandModule<CommonYargsOptions, DeployArgs> = {
	command: "deploy [directory]",
	describe:
		"Deploy a Worker, static site, or full-stack application to Cloudflare",
	builder,
	handler: async (argv) => {
		if (argv.force && !argv["dry-run"]) {
			log.warn(
				"Using --force may overwrite conflicting remote Worker changes."
			);
		}
		const preparedStaticAssets = await prepareStaticAssetsBuildOutput(argv, {
			isPreview: false,
		});
		await runUpload(preparedStaticAssets ? { ...argv, prebuilt: true } : argv, {
			command: "Deploy",
		});
	},
};

export default deployCommand;
