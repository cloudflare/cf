# cf (`packages/cli`)

Cloudflare CLI. Yargs-based, TypeScript, ESM, Node ≥ 22.

This package IS the CLI. It also owns the generator that produces its
per-API command surface: the forge plugin in `generator/plugin/`, which
forge runs (`forge generate --target wasm://...`) to write `src/commands/_generated/`.

## Critical Invariant: Contain API Knowledge

The cross-cutting runtime (`src/index.ts` and generic helpers under `src/lib/`) must remain a generic shell over whatever commands the generator emits into `src/commands/_generated/`. Product-specific behavior belongs in Forge unless it is one of the deliberately bounded hand-written exceptions below or the universal zone-name resolver used by global `--zone`.

- `src/index.ts` imports `generatedCommands` and registers them in a loop
- each generated top-level command root is registered through `lazyCommand`; selecting it loads the root's statically imported group/leaf subtree
- Adding a new API product is a forge change, not a cf change

If a generic runtime or generator change starts branching on a product name, first look for a Forge/OpenAPI annotation. The existing Worker-name derivation is a narrowly scoped generator exception; `context.ts` / `project-settings.ts` resolve an omitted Worker from source config for that helper. The zone runtime exception is likewise contained: `context.ts` delegates non-ID global zone values to `resolve.ts`, which validates the domain and calls `client.zones.list()` for the selected account. Do not use these as permission to spread product checks through the runtime.

**Documented exceptions:** `src/commands/hand-written.ts` is the central registry for every hand-written root, generated-parent presentation override, generated leaf override, added leaf command, and generated-tree subgroup. `generator/index.ts` bundles it, with each entry's `meta.ts` sidecar, into the generator plugin. `ai/run` and `registrar/registrations/create` replace spec-backed leaves; `workers/check`, `workers/types`, nested `workers/versions/create`, advisory-only `pages/deploy`, the cloudflared-backed `tunnels/quick-start` and `tunnels/run`, and the process-backed `access/*` workflows add local workflow leaves; Access also exposes its otherwise hidden generated parent; and `d1/migrations` plus `workers/triggers` add subgroups with no matching one-shot spec operation. Keep the implementations contained in their command directories, register them once in `hand-written.ts`, and retain drift guards for product-scoped entries.

## Wrangler Parity Triage

Classify a Wrangler difference before treating it as a cf bug:

- Missing or incorrect API CRUD belongs in the OpenAPI schema or a Forge
  overlay, then comes back through generation.
- Dev servers, builds, uploads, triggers, and other lifecycle mechanics belong
  to their project implementation or the shared library that owns the
  contract; cf should remain a coordinator and adapter.
- Different JSON-first output, ID-first inputs, config avoidance, or other
  deliberate cf semantics are not parity bugs by themselves.
- Truly CLI-only, multi-endpoint orchestration needs an explicitly bounded
  hand-written command, central registry metadata, and drift coverage.

Do not close a parity gap by adding product branches to generic runtime code.
Prefer an API/schema fix, a Forge annotation, or a shared primitive with a real
second consumer.

## Where to Edit

| Task                        | Location                                                                                                              |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Fix a generated command     | Overlay in `@cloudflare/forge` → regenerate                                                                           |
| Hand-written root command   | `src/commands/{auth,build,cli,completions,dev,deploy,init}/`, `schema.ts`, or `tools.ts`                              |
| Generated-tree exception    | `src/commands/{access,ai,registrar,d1,previews,tunnels,workers}/` plus the central registry and generator integration |
| Hand-written registry/meta  | `src/commands/{hand-written,hand-written-meta,root-commands}.ts`, per-command `meta.ts`                               |
| Auth / token / OAuth        | `src/lib/auth.ts`, `src/lib/oauth/`                                                                                   |
| Runtime value resolution    | `src/lib/context.ts`, `src/lib/resolve.ts`, `src/lib/project-settings.ts`                                             |
| Global CLI state            | `src/lib/state.ts`                                                                                                    |
| Local request routing       | `src/lib/local.ts`, `src/lib/local-runtime.ts`                                                                        |
| Build/deploy conversion     | `src/lib/{build-output,deploy-context,deploy-input}.ts`                                                               |
| Help labels and flag groups | yargs configuration in `src/index.ts` (no custom renderer)                                                            |
| Generator output shape      | `generator/plugin/` (rerun `pnpm generate`)                                                                           |
| Metadata JSON shape         | `generator/plugin/files.ts`                                                                                           |
| Shell completions           | `src/commands/completions/index.ts` (`@bomb.sh/tab`, backed by complete `commands.json` metadata)                     |

## Build

```bash
pnpm generate          # pinned public OpenAPI → commands
pnpm build             # generate, then Vite+ Pack build
pnpm --filter cf dev   # tsx src/dev.ts (no generate, no bundle)
pnpm --filter cf check:type
pnpm --filter cf test
```

Those commands are shown from the repository root. Package scripts invoke
Vite+ tasks declared in `vite.config.ts`. Build, type-check, and test tasks
depend on generation, including when invoked from this package directory.
Build and type-check tasks also build workspace dependencies first. `pnpm dev`
starts the source entry without generation or bundling. Task caching is disabled.

`pnpm generate` downloads `openapi.json` from the pinned
[cloudflare/api-schemas](https://github.com/cloudflare/api-schemas) revision in
`config.openApiVersion` (or reads a local `OPENAPI_BUNDLE` override), prepares
it, and runs the forge
binary with the generator plugin (`forge generate --target wasm://generator/cli.wasm`)
into a cleared `src/commands/_generated/`; a post-step formats the emitted
TypeScript. See "Generator plugin" below.

## Hand-Written Commands

`docs` is also a root entry. `cf docs search` calls the documentation website's
public AI Search endpoint, outside the platform API/SDK, and returns ranked
JSON page metadata without authentication. Agents fetch returned URLs with
`Accept: text/markdown` to read complete pages.

`auth`, `complete`, `dev`, `build`, `deploy`, `migrate`, `cli`, `schema`, and `tools` are root entries in `src/commands/hand-written.ts`, registered lazily by `src/index.ts`. `cf cli telemetry` is the telemetry-settings path. `cf migrate` uses `@cloudflare/codemods` to convert a Wrangler configuration to `cloudflare.config.ts` and report manual follow-up work. `cf dev` analyzes and, when needed, configures a project before running its canonical framework command, with an installed Cloudflare implementation as fallback. Autoconfig owns Vite/Vite+ command selection and plugin compatibility checks, including the minimum version for cf profiles and projects without a detected framework command. Until autoconfig raises its beta compatibility floor, cf additionally requires `@cloudflare/vite-plugin >=2.0.0-rc.0 <3` for Vite-based Build Output v1 producers, recording the failure during analysis and validating it after setup. Vite evaluates its own configuration; cf adds a `cloudflare()` hint when a successful Vite build produces no Build Output. Execute its returned dev/build commands through the project command runner; reserve delegate discovery for Wrangler. Bare commands prepend autoconfig's ordered `nodeModulesPaths`: the application's `node_modules/.bin` and ancestor directories up to its validated workspace root. Inherited PATH remains available for ordinary project commands. `cf build` follows the same routing and validates the resulting Build Output. `cf deploy`, `cf previews deploy`, and `cf workers versions create` accept an optional `[directory]` containing already-built, assets-only content and write it into Build Output without delegation; Preview output is marked with Preview context. The directory form reuses an optional source Worker config but rejects configured entrypoints and Containers, so server-side projects omit it and use the normal build path. Without the positional argument, these commands build first unless `--prebuilt` is passed, then read Build Output and call `@cloudflare/deploy-helpers`; Preview names use `--preview-name`, and version creation uploads without deploying. `cf workers triggers deploy` likewise builds by default or consumes `--prebuilt` Build Output, but only applies the configured triggers and does not accept an assets directory. Deploy-helper provisioning is enabled for supported bindings.

`previews` uses a generated group containing the hand-written `previews deploy` workflow. Its parent override opts into `createIfMissing`, so generation creates an empty API parent when the pinned schema has no Preview CLI operations. Future schema operations join the same group without colliding with a hand-written root.

The registry's other entries are spliced into the generated tree by the generator plugin, which `generator/index.ts` bundles them into: leaf overrides for `cf ai run` and `cf registrar registrations create`; added leaves for `cf workers check`, `cf workers types`, nested `cf workers versions create`, `cf tunnels quick-start`, `cf tunnels run`, and the process-backed `cf access` workflows; and subgroups for `cf d1 migrations` and `cf workers triggers`. The cloudflared-backed Tunnel and Access leaves delegate to the cf-managed cloudflared binary alongside their generated API-backed operations. `cf workers check` profiles the default Worker emitted through Build Output, or the one selected with `--worker`. Source Worker config access is bounded to the `worker.name` fallback for API-backed `cf workers` commands, `cf workers types`, which writes `.cloudflare/types/index.d.ts`, and the Worker upload `[directory]` workflows and detected static-site builds, which validate an optional assets-only Worker before emitting Build Output. The name fallback loads and validates the nearest config with the current `--mode` only when no Worker was supplied; explicit Workers and unrelated API commands keep Worker validation lazy. Version creation remains a project-aware Build Output workflow while the raw upload operations stay API-only. D1 migration apply targets a database identified by ID only, with `--dir` / `--pattern` / `--table` as flags rather than config; its bookkeeping is wire-compatible with `wrangler d1 migrations apply`.

## Dotenv and Child Processes

Any command that starts or delegates to another process must explicitly review
whether the child should inherit file-sourced Cloudflare credentials. The
default is that it should not. Add every resolved command name, including
aliases, to `GLOBAL_DOTENV_EXCLUSIONS` in `src/lib/dotenv.ts` when the child
does not intentionally consume those values. Commands that own dotenv loading
or do not consume Cloudflare credentials also belong in the exclusions.

If the parent needs dotenv values before spawning—for example, to call the API
or resolve the compliance region—use `withCloudflareDotEnv()` only around that
work. Its callback must finish, restoring the file values, before the child is
started. Do not suppress normal inheritance of values that were already
exported in the invoking environment.

Commands that consume Build Output load dotenv values with
`withBuildOutputDotEnv()` from `src/lib/build-output-dotenv.ts`. It reads the
output first and loads the files for the mode the output recorded, so deploys
read the same `.env.<mode>` files as the build. Callers must reject the
`--local` flag and validate `--mode` against the recorded mode.

Tests for these commands must show both sides of the boundary: file values are
available to the parent where required and sensitive file values are absent
when the child process starts. Update the exclusion tests whenever a command
or alias is added.

## Global Flags

`--zone` (`-z`), `--profile`, `--mode` (`-m`), `--temporary-account` (hidden), `--event-code` (hidden), `--quiet` (`-q`), `--help` (`-h`), `--version` (`-v`), `--local`, and `--persist-to`. `--mode` is available as `ctx.mode` when function-form exports in `cloudflare.config.ts` are evaluated. `--temporary-account` creates or reuses a temporary account when no credentials exist, and missing-credential errors recommend it. Help never provisions a temporary account, and `cf auth whoami` rejects both temporary-account flags. `--event-code` requires `--temporary-account` and is sent only when a new account is created; it is never cached, printed, or recorded in telemetry. `--persist-to` is valid only with `--local`; local mode starts and disposes a Miniflare instance over the project's state (`.cloudflare/state` next to the nearest `cloudflare.config.ts`, or `--persist-to`, which is required outside a project) without requiring a running dev server. Hand-written root commands reject `--local`, and generated endpoints without an explorer equivalent return a specific error. With `--local`, a generated `--dry-run` shows `local`, `persistTo`, and the explorer `path` instead of the API URL, and fails with that same error when the explorer has no matching route. Every generated command gets `--dry-run` (mutating and read alike — reads show URL/method/path params without a body preview). Almost every body operation gets `--body`; explicit `--file` is limited to eligible binary, multipart, and other non-JSON upload shapes. Destructive commands get `--force` (`-f`) at runtime. An API field never takes a flag cf owns. Its flag comes from `x-forge-params.<key>.flagName`, then its Fern name, then its wire name, and the wire name never changes. Generation fails, naming the operation, field, and flag, when that flag is reserved (see below) or is one cf adds to the command: `--dry-run`, `--body`, and `--force`/`-f` on every command, and `--file`, `--text`, and the `--script-name` alias where cf adds them. Fix this with a descriptive `flagName` in the upstream OpenAPI schema or Forge annotations. Local patches in `generator/cli-compat.overlay.yaml` are a last resort requiring the strong justification documented in the root `AGENTS.md`; existing patches are not precedent for new ones. Runtime-schema commands (`cf ai run`, `cf registrar registrations create`) move such a field to `--input-<flag>`, or leave it to `--body` when that name is taken too.

Normal structured API results are pretty-printed JSON. Null mutation results leave stdout empty and may print a TTY-only success marker on stderr. Endpoints declared as raw bytes or raw text write their payload directly to stdout, and some raw-byte commands accept `--text` to decode as UTF-8. Callers needing newline-delimited JSON can pipe structured results through `jq -c '.[]'` or similar; there is no global output-format `--format` / `--ndjson` flag, though some leaves use those words for endpoint-specific API parameters.

`cf auth whoami` (hidden alias: `cf whoami`) defaults to a human summary when
stdin and stdout are terminals, outside CI and detected agent contexts, and to
full JSON otherwise. Its command-specific `--json` / `--no-json` overrides that
choice. Start the summary with authentication status, identity and method, show profile information
only for named profiles, and retain account names and IDs and grouped OAuth scope
counts; catalogue failures must stay compact. Both output modes
describe the active credentials, so an environment API token must never inherit
stored OAuth scopes or expiry. `--quiet` retains the command result.

Account ID is resolved from the environment, the account settings in
`cloudflare.config.ts`'s default export, and workers-auth. The API token comes from
`CLOUDFLARE_API_TOKEN`; otherwise cf uses a stored, automatically refreshed
OAuth profile. There are no `--account-id` or `--api-token` flags.
Named OAuth profiles are selected by `--profile`, `CLOUDFLARE_AUTH_PROFILE`,
or the nearest directory binding, with the default profile as fallback.
Profiles select credentials, not accounts: without an account in the environment
or project config, cf selects one for the active profile on each invocation.
`cf dev --profile <name>` passes the selection to framework commands and
Cloudflare dev-server implementations through `CLOUDFLARE_AUTH_PROFILE` in
the child environment, overriding any inherited value.

### Reserved names

`flagOwnership` in `src/lib/global-options.ts` is the one policy the generator and the runtime-schema commands enforce. Besides the global flags and their aliases, it reserves:

- `--remote` — force production-API routing if local ever becomes the
  default in some context.
- `--cwd` — run as if from a different working directory (matches
  wrangler's `--cwd`). Project workflows currently resolve from
  `process.cwd()`; this name is reserved for an explicit override.
- `--config` / `-c` — explicit Cloudflare config-file path.
- `--experimental-*` — opt-in gates for unreleased features; reserved
  as a namespace.
- `--json`, `--ndjson`, `--pretty` — potential output-format toggles. Normal structured results are JSON today, while raw response endpoints remain raw; these names are claimed so future formatting choices do not collide.
- Any other single lowercase letter, for aliases.

The future names are not registered globally, so cf rejects them as unknown
unless a command explicitly supports one (`cf auth whoami` supports `--json`).
Add a new cross-cutting flag to `FUTURE_OPTION_NAMES` before shipping it;
`pnpm generate` then lists every API field that would take it. `cf schema` shows
the flag that fills a path or query parameter when the parameter has one;
cf resolves account parameters itself.

## Runtime Value Priority (highest → lowest)

- Account: `--temporary-account` → `CLOUDFLARE_ACCOUNT_ID` → project
  `cloudflare.config.ts` → workers-auth selection.
- Build Output deploy account and compliance region: the recorded
  `accountId` / `complianceRegion` → `CLOUDFLARE_ACCOUNT_ID` /
  `CLOUDFLARE_COMPLIANCE_REGION` → workers-auth selection / `public`. A
  variable that differs from a recorded setting is an error that names the
  dotenv file that set it, rather than either value silently winning. List
  new Build Output settings in `SETTING_ENV_VARIABLES`
  (`src/lib/build-output.ts`).
- Compliance region: `CLOUDFLARE_COMPLIANCE_REGION` → project
  `cloudflare.config.ts` → `public`.
- Zone: positional value → `--zone` → `CLOUDFLARE_ZONE_ID`.
- API-backed `cf workers` target: positional value / `--worker` (including
  aliases) → `worker.name` from the nearest `cloudflare.config.ts`, evaluated
  with `--mode`. Announce the fallback on stderr unless `--quiet` is set;
  destructive confirmations always name the resolved Worker.
- Deployed Worker name: `CLOUDFLARE_CI_OVERRIDE_WORKER_NAME` → the
  selected Build Output Worker's `name`. This is a Workers Builds override,
  read only from the process environment; it renames only that Worker and
  leaves binding targets unchanged.
- CI Worker tag check: `CLOUDFLARE_CI_MATCH_WORKER_TAG` → Wrangler's
  `WRANGLER_CI_MATCH_TAG`, passed to deploy-helpers for `cf deploy` and
  `cf workers versions create`.

## Generated (DO NOT EDIT)

- `src/commands/_generated/` — yargs command files, `_operations/` operation
  literals, and `_meta/*.json`

The output is tracked in git, owned by `pnpm generate`, and must not be hand-edited. Shell-completion scripts are no longer generated — `cf complete` (backed by `@bomb.sh/tab`) reads the complete generated and hand-written command tree from `_meta/commands.json`. `_meta/hand-written-commands.json` republishes the hand-written subset with root/leaf/subgroup/override provenance.

## Generator plugin

`generator/plugin/` is a forge plugin, written against
`@cloudflare/forge/plugin`. Its entry module is `generator/index.ts`. The
`task:generate:plugin` Vite+ task, which `task:generate` depends on, runs
`forge-plugin build` (from `@cloudflare/forge`, with jco) to compile the
entry to `generator/cli.wasm`, gitignored build output. `generate.ts` then
runs that component with `forge generate --target wasm://...`. It runs in
a sandboxed JavaScript engine (QuickJS), so it may only use the language: no
Node APIs, `Intl`, or I/O. `generator/plugin/tsconfig.json` type-checks it,
entry module included, that way, as part of `check:type`.

Since it reads nothing but the document, its config is bundled into it, and
typed (`Config` in `generator/plugin/hand-written.ts`). The entry imports the
hand-written registry, `src/commands/hand-written.ts`, as it is, so that
module must stay plain data that imports nothing; root loaders and telemetry
belong in `src/commands/root-commands.ts`. Anything else the plugin imports
from `src/` must likewise import nothing Node- or DOM-typed, as
`src/lib/command-meta.ts` does. That includes every command's `meta.ts`
sidecar, listed in `src/commands/hand-written-meta.ts`: a sidecar exports
its metadata `satisfies` `CommandMeta[]`, `LeafCommandMeta`, or
`LeafOverrideMeta`, by kind, and the list's types require exactly one per
registered command. The plugin keeps runtime checks only for what types
cannot tie together: a sidecar's identity matching its registration, and
its `--dry-run` option.

The plugin does not emit the request runtime. It lives in `src/api/` and
is imported as `#api`, like any other hand-maintained module.

forge calls the plugin's `generate` once, on one thread. It writes the
root index, the Access root, and `_meta/`, then each top-level group's
command modules and indexes. A command's files depend only on its own
operation. The metadata pass checks everything the files pass does, so it
reports every error. Keep new rules local to the operation.
`generateCliGroup` gets only its own group's operations, so a rule that
needs another group's operations can't see them.

Each group also writes a module for each of its methods, deprecated ones
included, at the method's path in the group tree:
`_generated/_operations/d1/database/query.ts` exports by default the
`Operation` of `d1.database.query`, `as const`; it is type-checked where it
is sent, as `Client.send` takes an `Operation`. Its `path` is a function of
the request built with the runtime's `path` tag
(``(request) => path`/zones/${request.zone_id}` ``), which encodes each
parameter, and that tag is the only thing it imports. An operation with a
`form` body also lists its `pathParams`, which the form leaves out.
Commands import theirs from it, and hand-written code imports from
`#operations/<resource>/…/<op>.js` rather than describing an operation
itself; `src/lib/api-operations.ts` only keeps the ones no generated command
calls.

A typed call passes a JSON body whole, as the request's `body`
(`client.send(operation, { body, ...params })`). The runtime sends it
as-is, and adds the `constants` of fields that allow one value.

JSON map body fields are emitted as one JSON object flag, accepting inline JSON
or `@path`. Their values, including empty objects, bypass body compaction so
an explicit empty map reaches the API. Maps required by the schema or CLI
metadata must also be present in `--body`.

Its tests are in `src/__tests__/generator/plugin/`. Deriving arguments and
emitting a command are plain functions of a resolved operation, tested
directly; tests that need forge to read a document use `generateFiles` from
`src/__tests__/helpers/forge-cli.ts`, which builds a test plugin once per
process.

## Formatting

Generated TS is formatted by Vite+ as the last step of `pnpm generate`
(see `generate.ts`). Historical `formatTypeScript()` calls inside forge's
transformer are removed — forge stays formatter-agnostic.

## Anti-Patterns

- **IMPORTANT: Never add JSDoc `@param` / `@returns` tags — they're
  redundant noise next to typed signatures.** Keep comments sparse and
  high-signal: explain _why_, not _what_. Don't narrate the code.
- Never add product-name branches to cross-cutting `src/index.ts` or `src/lib/`; keep the documented exceptions contained: command exceptions in their own directories and the universal zone-name resolver in `context.ts` and `resolve.ts`
- Share code only when a real second consumer has matching semantics. Keep
  cf-specific UX, generated-command runtime, and thin adapters local; do not
  extract them solely to reduce line count. Existing shared boundaries include
  workers-auth, autoconfig, build-output-utils, deploy-helpers, workers-utils,
  and containers-shared.
- Reuse `UNIVERSAL_OPTIONS`, `MUTATING_OPTIONS`, `BODY_OPTIONS`, and related Forge definitions where they own a flag. Keep generator-owned generic flags such as `--dry-run`, `--force`, and raw-output `--text` synchronized between the emitter and metadata.
- Never hard-code HTTP verbs — derive from finalized OpenAPI `opInfo.method`
- Never use `new Date()` in generated metadata — use `"build-time"` for
  deterministic output
- Never reintroduce `tsc`. Type checking uses `tsrs`.
- Never reintroduce `tsup` — Vite+ Pack emits chunked ESM that cooperates
  with `lazy-command` dynamic imports.

## Publishing

Per-PR and `main`-commit prereleases flow through [pkg-pr-new](https://pkg.pr.new) via `.github/workflows/prerelease.yml` on pull requests and pushes to `main`. Install a published PR or commit with:

```bash
pnpm i https://pkg.pr.new/cloudflare/cf/cf@<sha>
# or
pnpm i https://pkg.pr.new/cloudflare/cf/cf@<branch-name>
```

The old `scripts/publish-{alpha,,cf}.sh` scripts have been removed. Versioned
prereleases and stable releases use Changesets: `.github/workflows/changesets.yml`
opens or updates a Version Packages PR while changesets are pending, then
publishes to npm after that PR is merged. npm authentication uses
trusted-publishing OIDC rather than a long-lived token.

Vite+ Pack emits a minified bundle without source maps by default. The version in `package.json` is the source of truth for the public `cf` package.

`containers/ssh` is a hand-written leaf that shares SSH options, authorization requests, and transport with Wrangler through `@cloudflare/containers-shared`. Keep product wiring in the command directory and implementation changes upstream.

`containers/images/list` and `containers/images/delete` are hand-written leaves
registered with parent `containers/images`. They use the shared registry image
operations from `@cloudflare/containers-shared`; cf supplies authentication,
confirmation, and JSON output. Added leaves can target existing nested generated
groups through slash-separated parent paths. Keep their sidecars and collision
guards in sync. The image commands use the released
`@cloudflare/containers-shared@0.20.3` package.
