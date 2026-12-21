import { lazyCommand } from "#lib/lazy-command.js";

export default lazyCommand(
	"types",
	"Generate types from cloudflare.config.ts",
	() => import("./command.js"),
	{
		command: "workers types",
		classification: {
			safeFlags: ["include-runtime"],
			shortFlagAliases: {
				c: { canonical: "config", type: "value" },
				o: { canonical: "output", type: "value" },
			},
		},
	}
);
