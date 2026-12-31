# cf

A unified command-line interface for Cloudflare, generated from Cloudflare's public OpenAPI surface and published as the unscoped `cf` npm package.

To learn more about cf, see the [announcement blog post](https://blog.cloudflare.com/cloudflare-cf-cli-launch/).

## Install

```sh
npm install -g cf
```

cf requires Node.js 22.19.0 or later.

Alternatively, install cf with [Homebrew](https://formulae.brew.sh/formula/cloudflare-cli):

```sh
brew install cloudflare-cli
```

Update a Homebrew installation with `brew upgrade cloudflare-cli`.

Run `cf self-update` to install the `latest` release using the package manager that
owns the running installation (npm, pnpm, Yarn, Bun, or Vite+). If your project pins
`cf`, run the command in that project to update its dependency. To update your
global copy, run it outside projects that pin `cf`. Global Yarn installs are
supported for Yarn Classic only. If you installed `cf` as part of a global pnpm
group, update that group manually to avoid changing its other packages.

Use `cf self-update --dry-run` to see the command without installing anything, or
`cf self-update <tag-or-version>` to choose a specific release. For one-shot runs,
specify the version when launching cf instead (for example, `npx cf@latest`).

## Quick start

```sh
cf auth login        # Authenticate with Cloudflare
cf --help            # Browse all commands
cf <command> --help  # Per-command help
cf complete bash --install     # Install shell completions
```

## License

Licensed under either the Apache License 2.0 or the MIT License, at your
option.

Generated API commands follow the shape `cf <product> [group…] <operation>`. Use help or shell completion to discover the current surface; it changes with the pinned public OpenAPI release.

## Authentication

cf resolves credentials in this order:

1. `CLOUDFLARE_API_TOKEN` environment variable
2. The OAuth profile selected by `--profile`, `CLOUDFLARE_AUTH_PROFILE`, the
   nearest directory binding, or the default profile (refreshed automatically)

Use `cf auth create`, `delete`, `activate`, `deactivate`, and `list` to manage
named profiles. `cf auth login` and `cf auth logout` manage the default profile.

`cf dev --profile <name>` passes the selected profile to framework development
commands and Cloudflare dev-server implementations through
`CLOUDFLARE_AUTH_PROFILE`, overriding any inherited value. The development
server needs `@cloudflare/workers-auth` 0.17.0 or newer to use the selected
credentials. Wrangler delegates require Wrangler 4.163.0 or newer. For Vite
projects, use `@cloudflare/vite-plugin@^2.0.0` to produce compatible
Build Output.

Use `cf auth login --use-keyring` to encrypt OAuth credentials with a key stored
in your OS keychain. The choice is saved across invocations and applies to all
profiles. Use `cf auth login --no-use-keyring` to save a preference for plaintext
storage. Unless `CLOUDFLARE_AUTH_USE_KEYRING=true` is set, this also removes saved
encrypted credentials, so affected profiles must authenticate again.
`CLOUDFLARE_AUTH_USE_KEYRING=true` or `false` overrides the saved preference.

## Projects

`cf init [directory]` starts a project. If you leave out the directory and do not use `--from-worker`, cf asks for one (use `cf init .` for the current directory in scripts). In a new or empty directory (only `.git` is allowed), it creates a hello-world Worker with `cloudflare.config.ts`, `vite.config.ts`, `vitest.config.ts`, `src/index.ts`, `test/index.test.ts`, `tsconfig.json`, `package.json`, and `.gitignore` (plus `pnpm-workspace.yaml` for pnpm or `.yarnrc.yml` for Yarn), then installs dependencies with the package manager you choose (`--package-manager`, or `--no-install` to skip) and, once they are installed, generates Worker types in `.cloudflare/types/index.d.ts`. With `--no-install`, the types are generated later by `cf dev` or the project's `typecheck` script, which runs `cf workers types && vp check --no-fmt --no-lint`. In a directory that already contains files, it sets up the existing project for Cloudflare instead, offering first to migrate the project's Wrangler config if it has one; a project that's already set up is left as it is. If the migration is declined, or there's no terminal to ask, it stops and names the `cf migrate` command to run. Once setup succeeds, it finishes with the next steps to run.

`cf init [directory] --from-worker <worker-name>` downloads the active version of an existing Worker into a new or empty directory and writes `cloudflare.config.ts` without changing the remote Worker. Omit the directory to use the Worker name. This requires a single active ES module version and does not support Python Workers, static assets, container-backed Durable Objects, or Node.js compatibility v1. Secret values are not downloaded.

New Worker projects use a local Vite+ toolchain. `cf dev` and `cf build` run `vp dev` and `vp build` through autoconfig. Package-manager overrides make plugins share Vite+'s Vite core and bundled Vitest version, which avoids duplicate Vite instances and split test runner state. The test plugin loads `cloudflare.config.ts` with `cloudflareTest({ config: true })`.

```sh
cf init my-worker
cd my-worker
cf dev
```

`cf dev` and `cf build` detect supported projects, run autoconfiguration when needed, and invoke the canonical framework command or an installed Cloudflare implementation. Successful builds produce standardized Build Output.

`cf deploy` builds by default and then uploads that output. `cf workers versions create` uploads a version without deploying it, and `cf workers triggers deploy` applies the configured routes and cron schedules. Pass `--prebuilt` to any of these commands to reuse existing Build Output. Alternatively, `cf deploy [directory]`, `cf previews deploy [directory]`, and `cf workers versions create [directory]` upload prebuilt assets-only output without invoking project tooling; omit the directory for projects with server-side code.

## Local resources

Add `--local` to a supported command to run it against a short-lived Miniflare instance backed by cf's persisted local state. Cold-state support includes KV key get/list/update/delete and bulk get, D1 raw plus D1 migration list/apply, and R2 object get/upload/list and array-body bulk delete. Some Durable Object and Workflow operations additionally require a compatible live registry peer that advertises their bindings. Use `--persist-to <directory>` to select a different state directory; it is valid only with `--local`. Commands with no local explorer equivalent return an error instead of falling through to production.

## Output

Structured API results are pretty-printed JSON on stdout. Generated `binary` and `text` response kinds instead write their payload directly to stdout, preserving binary output for redirection; some binary commands provide `--text` for UTF-8 decoding. Everything else goes to stderr: prompts, progress, notices, warnings, errors, null-result success markers, and the messages of commands such as `cf init`, `cf build` and `cf deploy`. `--quiet` hides notices and success markers but never warnings or prompts. Pipe JSON results through `jq` for newline-delimited or filtered output.

Detected agents and non-interactive sessions (including CI) get a structured JSON error record instead of a pretty error. On failure, parse only the last non-empty line of stderr; earlier lines can contain plain-text warnings, progress, or subprocess output.

Interactive prompts can work while stdout is redirected if stdin and stderr are terminals outside CI. Detected agents and non-interactive sessions skip prompts for missing required flags; pass the values explicitly, or pipe a secret value via stdin where supported. Pass `--force` in these sessions for generated delete confirmations or to replace an active traffic split with `cf deploy`. Some other confirmations in `cf deploy` and `cf workers triggers deploy` still ask only when stdout is a terminal, and go ahead without asking otherwise. Progress animation also requires a color-capable stderr and is disabled in JSON error mode or by `CF_QUIET=1`.

cf uses a semantic colour palette designed to remain legible on both light and
dark terminal backgrounds. Set `NO_COLOR=1` to disable styling entirely.

When stderr is a terminal outside CI, cf reports its status to the terminal with [OSC 7501](https://www.superlogical.com/rex/docs/build/program-status): working, blocked on a prompt or login, and the steps and outcome of `cf build`, `cf deploy`, `cf previews deploy` and `cf workers versions create`. Terminals that do not support it ignore the sequence. Recognised terminals also show progress in the tab title or OS taskbar with OSC 9;4. Set `CF_NO_OSC_PROGRESS=1` or `CF_QUIET=1`, or pass `--quiet`, to disable both. Set `CF_FORCE_OSC_PROGRESS=1` to enable OSC 9;4 for an unrecognized compatible terminal.

## Documentation

Search live Cloudflare guides and examples without logging in:

```sh
cf docs search "schedule a worker"
```

Results are a ranked JSON array containing `title`, `description`, and `url`.
Fetch a result's URL with the `Accept: text/markdown` header to read the full
page as Markdown.

- [Cloudflare developer docs](https://developers.cloudflare.com/)
- [cf CLI telemetry](https://github.com/cloudflare/cf/blob/main/packages/cli/telemetry.md)
