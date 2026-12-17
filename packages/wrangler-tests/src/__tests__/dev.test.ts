import { describe, it } from "vite-plus/test";

// cf dev selects and launches the project's dev server. These cases assert
// Wrangler's dev pipeline behavior, including how Wrangler interprets --port,
// --ip, --inspector-port, and --env after launch. They do not test cf's forwarding
// contract; the CLI suite tests representative forwarding, such as --mode and
// --port. Keep the Wrangler cases as skips.
describe("dev", () => {
	describe("config file support", () => {
		it.skip("should support wrangler.toml");
		it.skip("should support wrangler.json");
		it.skip("should support wrangler.jsonc");
	});

	describe("authorization without env var", () => {
		it.skip(
			"should kick you to the login flow when running wrangler dev in remote mode without authorization"
		);
	});

	describe("authorization with env var", () => {
		it.skip("should use config.account_id over env var");
		it.skip("should use env var when config.account_id is not set");
	});

	describe("compatibility-date", () => {
		it.skip(
			"should not warn if there is no wrangler.toml and no compatibility-date specified"
		);
		it.skip(
			"should warn if there is a wrangler.toml but no compatibility-date"
		);
		it.skip(
			"should not warn if there is a wrangler.toml but compatibility-date is specified at the command line"
		);
	});

	describe("entry-points", () => {
		it.skip("should error if there is no entry-point specified");
		it.skip("should use `main` from the top-level environment");
		it.skip("should use `main` from a named environment");
		it.skip(
			"should use `main` from a named environment, rather than the top-level"
		);
	});

	describe("routes", () => {
		it.skip("should pass routes to emitConfigUpdate");
		it.skip(
			"should error if custom domains with paths are passed in but allow paths on normal routes"
		);
		it.skip("should warn on mounted paths in dev");
	});

	describe("host", () => {
		it.skip("should resolve a host to its zone");
		it.skip("should read wrangler.toml's dev.host");
		it.skip("should read --route");
		it.skip("should read wrangler.toml's routes");
		it.skip("should read wrangler.toml's environment specific routes");
		it.skip("should strip leading `*` from given host when deducing a zone id");
		it.skip(
			"should strip leading `*.` from given host when deducing a zone id"
		);
		it.skip("should, when provided, use a configured zone_id");
		it.skip("should, when provided, use a zone_name to get a zone_id");
		it.skip("should find the host from the given pattern, not zone_name");
		it.skip("should fail for non-existing zones, when falling back from */*");
		it.skip("should fallback to zone_name when given the pattern */*");
		it.skip("fails when given the pattern */* and no zone_name");
		it.skip(
			"given a long host, it should use the longest subdomain that resolves to a zone"
		);

		describe("should, in order, use args.host/config.dev.host/args.routes/(config.route|config.routes)", () => {
			it.skip("config.routes");
			it.skip("config.route");
			it.skip("--routes");
			it.skip("config.dev.host");
			it.skip("host");
		});

		it.skip("should error if a host can't resolve to a zone");
		it.skip("should not try to resolve a zone when starting in local mode");
	});

	describe("local upstream", () => {
		it.skip("should use dev.host from toml by default");
		it.skip("should use route from toml by default");
		it.skip("should respect the option when provided");
	});

	describe("custom builds", () => {
		it.skip("should run a custom build before starting `dev`");
		it.skip(
			"should run a custom build of multiple steps combined by && before starting `dev`"
		);
		it.skip(
			"should throw an error if the entry doesn't exist after the build finishes"
		);
		describe(".env", () => {
			it.skip("should pass environment variables from `.env` to custom builds");
			it.skip(
				"should prefer to load environment variables from `.env.<environment>` if `--env <environment>` is set"
			);
			it.skip(
				"should use default `.env` if `.env.<environment>` does not exist"
			);
			it.skip(
				"should not override environment variables already on process.env"
			);
			it.skip(
				"should prefer to load environment variables from a custom path `.env` if `--env-file` is set"
			);
			it.skip(
				"should prefer to load environment variables from a custom path `.env` if multiple `--env-file` is set"
			);
			it.skip("should show reasonable debug output if `.env` does not exist");
		});
	});

	describe("upstream-protocol", () => {
		it.skip("should default upstream-protocol to `https` if remote mode");
		it.skip("should warn if `--upstream-protocol=http` is used in remote mode");
		it.skip("should default upstream-protocol to local-protocol if local mode");
		it.skip(
			"should default upstream-protocol to http if no local-protocol in local mode"
		);
	});

	describe("local-protocol", () => {
		it.skip("should default local-protocol to `http`");
		it.skip("should use `local_protocol` from `wrangler.toml`, if available");
		it.skip("should use --local-protocol command line arg, if provided");
	});

	describe("ip", () => {
		it.skip("should default ip to localhost");
		it.skip("should use to `ip` from `wrangler.toml`, if available");
		it.skip("should use --ip command line arg, if provided");
	});

	describe("inspector port", () => {
		it.skip("should use 9229 as the default port");
		it.skip("should read --inspector-port");
		it.skip("should read dev.inspector_port from wrangler.toml");
		it.skip("should error if a bad dev.inspector_port config is provided");
	});

	describe("inspector ip", () => {
		it.skip("should default inspector ip to 127.0.0.1");
		it.skip("should read --inspector-ip");
		it.skip("should read dev.inspector_ip from wrangler config");
		it.skip(
			"should use --inspector-ip over dev.inspector_ip from wrangler config"
		);
		it.skip("should error if a bad dev.inspector_ip config is provided");
	});

	describe("port", () => {
		it.skip("should default port to 8787 if it is not in use");
		it.skip("should use `port` from `wrangler.toml`, if available");
		it.skip("should error if a bad dev.port config is provided");
		it.skip("should use --port command line arg, if provided");
		it.skip("should use a different port to the default if it is in use");
	});

	describe("container engine", () => {
		it.skip("should default to socket of current docker context");
		it.skip("should be able to be set by config");
		it.skip("should be able to be set by env var");
	});

	describe("durable_objects", () => {
		it.skip(
			"should warn if there are remote Durable Objects, or a missing lifecycle for local Durable Objects"
		);
	});

	describe("variable display", () => {
		it.skip(
			"should render config vars literally, --var as hidden, and .dev.vars as hidden"
		);
	});

	describe(".dev.vars", () => {
		it.skip(
			"should override `vars` bindings from `wrangler.toml` with values in `.dev.vars`"
		);
		it.skip(
			"should prefer `.dev.vars.<environment>` if `--env <environment> set`"
		);
	});

	describe("secrets config", () => {
		it.skip("should load declared secrets from .dev.vars");
		it.skip("should load declared secrets from .env when no .dev.vars exists");
		it.skip(
			"should load declared secrets from process.env when not in .dev.vars or .env"
		);
		it.skip("should prefer .dev.vars over .env for declared secrets");
		it.skip("should warn when a required secret is missing");
		it.skip("should only include declared secrets from .dev.vars");
		it.skip("should not treat --var values as secrets");
		it.skip("should exclude .dev.vars keys when `secrets` is defined");
		it.skip(
			"should still read .dev.vars when secrets is not defined (backward compat)"
		);
	});

	describe(".env in local dev", () => {
		it.skip("should get local dev `vars` from `.env`");
		it.skip(
			"should not load local dev `vars` from `.env` if there is a `.dev.vars` file"
		);
		it.skip(
			"should not load local dev `vars` from `.env` if CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV is set to false"
		);
		it.skip(
			"should get local dev `vars` from appropriate `.env.<environment>` files when --env=<environment> is set"
		);
		it.skip(
			"should get local dev vars from appropriate `.env` files when --env=<environment> is set but no .env.<environment> file exists"
		);
		it.skip(
			"should get local dev `vars` from `process.env` when `CLOUDFLARE_INCLUDE_PROCESS_ENV` is true"
		);
		it.skip(
			"should get local dev `vars` from appropriate `.env.<environment>` files when --env-file is set"
		);
		it.skip(
			"should get local dev `vars` from appropriate `.env.<environment>` files when multiple --env-file options are set"
		);
	});

	describe("serve static assets", () => {
		it.skip("should error if --site is used with no value");
		describe("should indicate whether Sites is being used", () => {
			it.skip("no use");
			it.skip("--site arg");
		});
	});

	describe("--assets", () => {
		it.skip("should not require entry point if using --assets");
		it.skip("should error if config.site and config.assets are used together");
		it.skip("should error if config.site and --assets are used together");
		it.skip(
			"should error if an ASSET binding is provided without a user Worker"
		);
		it.skip("should warn if run_worker_first=true but no binding is provided");
		it.skip(
			"should error if run_worker_first is true and no user Worker is provided"
		);
		it.skip(
			"should error if directory specified by '--assets' command line argument does not exist"
		);
		it.skip(
			"should error if directory specified by '[assets]' configuration key does not exist"
		);
		it.skip(
			"should error with a clear error message if the path specified by '--assets' command line argument is a file, not a directory"
		);
		it.skip(
			"should error with a clear error message if the path specified by '[assets]' configuration key is a file, not a directory"
		);
	});

	describe("service bindings", () => {
		it.skip("should warn when using service bindings");
		it.skip("should show self-bindings as connected");
	});

	describe("print bindings", () => {
		it.skip("should print bindings");
		it.skip("should mask vars that were overriden in .dev.vars");
	});

	describe("`browser run binding", () => {
		it.skip("should not show error when running locally");
	});

	it.skip("should error helpfully if pages_build_output_dir is set");

	describe("containers", () => {
		it.skip("should warn when run in remote mode with (enabled) containers");
		it.skip("should not warn when run in remote mode with disabled containers");
	});

	describe("generate types", () => {
		it.skip("should default `generate_types` to `false`");
		it.skip(
			"should set `generate_types` to `true` when `--types` flag is passed"
		);
		it.skip(
			"should set `generate_types` to `true` when `--types=true` is passed"
		);
		it.skip(
			"should set `generate_types` to `false` when `--types=false` is passed"
		);
		it.skip("should read `dev.generate_types` from wrangler config file");
		it.skip(
			"should allow `--types` flag to override `dev.generate_types` from config"
		);
		it.skip(
			"should allow `--types=false` to override `dev.generate_types` from config"
		);

		describe("type file regeneration", () => {
			it.skip("should warn about out of date types when `--types` is not set");
			it.skip(
				"should warn about out of date types when `dev.generate_types` is `false` in config"
			);
			it.skip(
				"should regenerate types when `--types` flag is set and types are out of date"
			);
			it.skip(
				"should regenerate types when `dev.generate_types` is `true` in config and types are out of date"
			);
			it.skip("should not warn about types if the types file does not exist");
			it.skip("should not regenerate types when types file is up to date");
		});
	});

	describe("multi-worker mode", () => {
		it.skip("should pass --env to auxiliary workers");
	});
});
