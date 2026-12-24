import { withTelemetry } from "../../../../lib/telemetry/index.js";
import { runUpload, sharedUploadBuilder } from "../../../deploy/shared.js";
import {
	prepareStaticAssetsBuildOutput,
	staticAssetsDirectoryOption,
} from "../../../deploy/static-assets.js";
import { forceDescription } from "./meta.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { Argv, CommandModule } from "yargs";
import { commandOptions } from "#lib/file-options.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		sharedUploadBuilder(yargs)
			.positional("directory", staticAssetsDirectoryOption)
			.hide("local")
			.hide("persist-to")
			.epilogue("Local simulation (--local) is not supported by this command."),
		{
			"preview-alias": {
				type: "string",
				description: "Preview alias for this Worker Version",
				requiresArg: true,
			},
			force: {
				type: "boolean",
				alias: "f",
				description: forceDescription,
				default: false,
			},
		}
	);
}

type VersionsCreateArgs = InferArgs<typeof builder>;

const versionsCreateCommand: CommandModule<
	CommonYargsOptions,
	VersionsCreateArgs
> = {
	command: "create [directory]",
	describe: "Upload a new Worker Version without deploying it",
	builder,
	handler: async (argv) => {
		if (argv.local) {
			throw new Error(
				"--local is not supported by cf workers versions create."
			);
		}

		const preparedStaticAssets = await prepareStaticAssetsBuildOutput(argv, {
			isPreview: false,
		});
		await runUpload(preparedStaticAssets ? { ...argv, prebuilt: true } : argv, {
			command: "Version upload",
		});
	},
};

export default withTelemetry(versionsCreateCommand, {
	command: "workers versions create",
	classification: { safeFlags: ["dry-run", "prebuilt"] },
});
