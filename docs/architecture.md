# Architecture and development reference

Read the sections relevant
to your task; repository-wide working rules remain in [AGENTS.md](../AGENTS.md).
Paths below are relative to the repository root unless a section uses the
`packages/cli/` layout. Implementation and tests are the source of truth.

- [Layout](#layout), [where to edit](#where-to-edit), and
  [library map](#library-map-packagesclisrclib)
- [Tooling](#tooling), [pipeline](#pipeline), and [commands](#commands)
- [Critical invariants](#critical-invariants) and
  [generator conventions](#generator-conventions)
- [UX conventions](#ux-conventions) and [global flags](#global-flags)
- [Forge and OpenAPI updates](#forge-package-and-openapi-pin),
  [dependency patches](#patched-deps), and
  [annotations](#common-forge-side-annotations-cf-reads)
- [Publishing](#publishing)

## Layout

```
cf/
├── packages/cli/       # cf — CLI + generator
│   ├── src/
│   │   ├── index.ts            # yargs entry; registers lazy-loaded generated
│   │   │                       # commands + hand-written commands
│   │   ├── dev.ts              # tsx entry wrapper (maps CliExit → process.exit);
│   │   │                       # NOT the `cf dev` command
│   │   ├── version.ts          # VERSION resolver from bundled package JSON
│   │   ├── config.ts           # public config types / defineConfig entry
│   │   ├── api/                # thin request runtime (`#api`): Client, ApiError
│   │   ├── commands/
│   │   │   ├── _generated/     # tracked generated source; rewritten by pnpm generate
│   │   │   ├── hand-written.ts # central root/leaf/override/subgroup registry
│   │   │   │                   # (plain data, imports nothing; the plugin bundles it)
│   │   │   ├── root-commands.ts# each root's lazy loader + telemetry
│   │   │   ├── auth/           # hand-written: login, logout, whoami, profiles
│   │   │   ├── login/          # hidden `cf login` alias for `cf auth login`
│   │   │   ├── whoami/         # hidden `cf whoami` alias for `cf auth whoami`
│   │   │   ├── cli/            # hand-written: search and telemetry settings
│   │   │   ├── telemetry/      # implementation of `cf cli telemetry`
│   │   │   ├── completions/    # hand-written: `cf complete` (@bomb.sh/tab)
│   │   │   ├── dev/            # hand-written: `cf dev` (impl discovery + spawn)
│   │   │   ├── build/          # hand-written: direct framework/delegate build
│   │   │   ├── deploy/         # hand-written: `cf deploy` (Build Output → upload)
│   │   │   ├── migrate/        # hand-written: Wrangler-to-cf config migration
│   │   │   ├── previews/       # hand-written: `cf previews deploy`
│   │   │   ├── init/           # hand-written: `cf init`
│   │   │   │                   # (hello-world scaffold or autoconfig setup)
│   │   │   ├── containers/     # hand-written: local image build/push leaves
│   │   │   ├── observability/tail/ # hand-written: live tail streaming
│   │   │   ├── durable-objects/export/ # hand-written: SQLite download
│   │   │   ├── tunnels/        # hand-written cloudflared-backed leaves
│   │   │   ├── workers/check/          # hand-written local startup profiling leaf
│   │   │   ├── workers/triggers/       # hand-written `cf workers triggers` subgroup
│   │   │   ├── workers/versions/create/# hand-written Build Output leaf override
│   │   │   ├── d1/migrations/  # hand-written: `cf d1 migrations` (spliced into
│   │   │   │                   # the generated d1 tree — see hand-written.ts)
│   │   │   ├── schema.ts       # hand-written: dump JSON-schema for an op
│   │   │   └── tools.ts        # hand-written: list/print MCP tool definitions
│   │   ├── lib/                # see "Library Map" below
│   │   └── __tests__/          # vitest + MSW harness (unit + command tests)
│   ├── generator/              # the forge plugin that generates the commands,
│   │   │                       # and OpenAPI preparation for it
│   │   ├── plugin/             # the plugin: OpenAPI model → yargs commands + metadata
│   │   ├── index.ts            # the plugin's entry module: registry + meta.ts sidecars
│   │   ├── cli.wasm            # gitignored; task:generate:plugin compiles index.ts
│   │   ├── cli-audience.ts     # drops operations outside the cf-cli audience
│   │   ├── cli-compat.overlay.yaml # standard OpenAPI overlay for temporary annotations
│   │   ├── cli-compat-guards.ts # checks compatibility preconditions against the pinned spec
│   │   └── openapi-overlay.ts  # validates and applies overlays with forge
│   ├── bin/cf                  # binary entry — loads lightweight delegation,
│   │                           # then imports dist/index.mjs when staying local
│   ├── bin/cloudflare          # the `cloudflare` bin: its own file, so argv[1] names the alias; loads bin/cf
│   ├── dist/                   # gitignored, written by Vite+ Pack (chunked ESM)
│   ├── generate.ts             # OpenAPI fetch + preparation → forge generate --target wasm://<plugin>
│   ├── vite.config.ts          # test and production ESM bundle config
│   └── build-test.mjs          # compiled bundle for Wrangler compatibility tests
├── packages/wrangler-tests/    # imported wrangler test corpus, using
│                               # ../cli/dist/index.mjs (MSW-mocked)
├── fixtures/                   # cf dev discovery fixtures (vite-plugin +
│                               # wrangler-bundler projects)
├── usecases/                   # per-command usage-scenario YAML catalogue
├── scripts/                    # OpenAPI updater + Renovate changeset writers
├── renovate.json5              # dependency updates, incl. the Forge package pin
├── .github/workflows/          # CI, changesets publish, prerelease, benchmark,
│                               # review, Renovate, Update OpenAPI
├── pnpm-workspace.yaml         # dependency patches, catalogs, and build scripts
├── package.json                # scripts/deps + pnpm version
└── vite.config.ts              # Vite+ tasks, lint, and format settings
```

## Tooling

Based on `workers-sdk` but using vite+ rather than turborepo:

- **Vite+** — task orchestration, formatting, type-aware linting, Vitest,
  and Pack bundling. Package `run.tasks` declare prerequisites; pnpm scripts
  invoke them through `vp run`. Task caching is disabled while inputs and
  outputs are audited; uncached tasks inherit the calling environment.
- **tsrs** — type checking, no `tsc`.
- **pnpm 12** with `blockExoticSubdeps` +
  `allowBuilds: { esbuild: true, workerd: true }`.
- **Vite+ Pack** — Rolldown-based ESM bundler. Outputs chunked `dist/*.mjs`
  so command modules can be dynamically imported.

Test infrastructure is split across two packages:

- **`packages/cli/`** — first-class vitest harness at
  `packages/cli/vite.config.ts` (`pool: "forks"`) driving in-package
  unit + command-level tests under `src/__tests__/` (67 test files
  covering auth, config, context, build-output, deploy, Workers check,
  `cf dev` discovery/spawn, `--local`, plus MSW-mocked end-to-end command tests
  for zones/kv/r2/d1). Helpers under `__tests__/helpers/` (`run-cf.ts`,
  `msw.ts`, `mock-deploy-context.ts`, `serialize-form-data-entry.ts`).
  `pnpm test` from the cli package. Filter to one file by passing its path
  directly, for example `pnpm test src/__tests__/lib/local-e2e.test.ts`
  (do not insert `--`, which causes Vitest to run the full suite).
- **`packages/wrangler-tests/`** — the imported wrangler test corpus,
  re-targeted at cf by aliasing `cf` → `../cli/dist/index.mjs` and
  `@clack/prompts` → a dialog mock. Its test tasks depend on CLI generation
  and a bundle that keeps mock-sensitive dependencies external. Uses MSW
  for HTTP mocking.

`.github/workflows/ci.yml` runs generation, repository checks, the CLI suite, and the Wrangler compatibility suite on every PR, merge-queue candidate, and push to `main` (for the Cloudflare-owned repository). After `pnpm check` regenerates commands, the `check` job fails if `_generated/` has modified, deleted, or untracked files. This catches output that needs regenerating against the merged base before it reaches `main`. Additional confidence:

- The forge-side type system + the OpenAPI spec (every emitted command
  and its `Operation` is type-checked against `#api`).
- `pnpm check:type` (tsrs) across workspace packages, including the full
  generated CLI tree and the container fixture. Dependency builds run first
  so the fixture can resolve `cf/config` declarations.
- `cli-startup-bench.yml` — hyperfine benchmark of `cf --help` cold
  start, posted as a sticky comment on PRs.

## Pipeline

```
pnpm build
  └─ vp run -r task:build
       └─ cf#task:build (vp pack), after cf#task:generate
            ├─ cf#task:generate:plugin
            │    └─ forge-plugin build generator/index.ts -o generator/cli.wasm
            └─ cf#task:generate: tsx packages/cli/generate.ts
                 ├─ fetch pinned cloudflare/api-schemas openapi.json (or local bundle)
                 ├─ prepare it (hidden ops, account/zone routes, cf-cli audience)
                 ├─ rm -rf _generated/
                 ├─ forge normalize --leave-old-extensions -
                 │    └─ pipe normalized JSON into forge generate - --target wasm://generator/cli.wasm --out _generated
                 └─ vp fmt _generated/               # post-format emitted TS
```

forge (the `@cloudflare/forge` binary, installed from the versioned npm package) parses
the document; the command generator is a forge plugin that lives here, in
`packages/cli/generator/plugin/`. It is TypeScript written against
`@cloudflare/forge/plugin`, which `forge-plugin build` compiles to a
WebAssembly component that forge runs. It walks forge's model of the
operations, each top-level group's commands in turn, and emits:

- `src/commands/_generated/<resource>/<sub>/<op>.ts` — yargs command modules
- `src/commands/_generated/_operations/<resource>/<group>/<op>.ts` — one
  module per method, at its path in the group tree, whose default export is
  its `Operation` (`d1.database.query` in `_operations/d1/database/query.ts`);
  its command sends it, and hand-written code imports it as
  `#operations/<resource>/<group>/<op>.js`
- `src/commands/_generated/<resource>/index.ts` — resource indexes that statically import/register that selected root's sub-groups and leaves
- `src/commands/_generated/index.ts` — top-level lazy registry
  (`generatedCommands: GeneratedCommand[]`)
- `src/commands/_generated/_meta/commands.json` — full command catalogue
- `src/commands/_generated/_meta/hand-written-commands.json` — hand-written subset with root/leaf/subgroup/override provenance
- `src/commands/_generated/_meta/schemas.json` — per-op JSON schema metadata, with the flag that fills a path or query parameter when it has one and the item type of array body fields

`generate.ts` cleans the directory first; Vite+ formats afterward (kept
out of the generator so it stays format-agnostic). A plugin reads nothing
but the document, so its entry module, `generator/index.ts`, bundles what
else it needs. It imports the hand-written registry,
`src/commands/hand-written.ts`, directly: that module is plain data and
imports nothing, and the root commands' loaders and telemetry live apart in
`src/commands/root-commands.ts` so the bundle never follows them. It
imports each command's `meta.ts` sidecar the same way, through
`src/commands/hand-written-meta.ts`, whose types require exactly one typed
sidecar per registered command. The `task:generate:plugin` Vite+ task,
which `task:generate` depends on, runs `forge-plugin build` to compile the
entry to the gitignored `generator/cli.wasm`. Running
`generate.ts` directly requires that component to exist already.

The commands send their requests through cf's thin runtime in `src/api/`
(`Client`, `ApiError`, `Page`), imported as `#api`. It is ordinary hand-maintained
source; the generator doesn't emit it. A typed call is
`client.send(operation, request)`: `request` is one object of the path,
query and body fields (a JSON body is its `body`), and the `Operation`
literal says where each goes, how the response is read, and which status
errors the operation declares. Commands whose request can't be expressed
that way send a passthrough `requestApi` call instead.

Shell completions are no longer generated — `cf complete` is backed by
`@bomb.sh/tab`, which parses the command/option tree at runtime from
the complete generated and hand-written `_meta/commands.json` catalogue (see
`src/commands/completions/index.ts`). The init script itself is static, so
`cf complete <shell> --install` writes it to `completions/<name>.<ext>`, where
`<name>` is the executable in use (`cf` or `cloudflare`, each registering and
calling back only itself), under
cf's config directory (`getCfConfigPath()`) for the shell to load without
spawning cf (an rc line that skips a missing file, or a symlink into fish's
autoloaded completions); TAB callbacks rewrite installed scripts whose content differs
from the running cf's, and never create missing ones
(`src/commands/completions/install.ts`).

`pnpm build` runs Vite+ Pack, which:

- Bundles `src/index.ts` to `dist/` as chunked ESM. Dynamic top-level-root imports provide the primary code-splitting boundaries; shared modules may be factored into additional chunks.
- resolves the CLI version from the statically bundled package JSON import.
- Its config can define `PACKAGE_PRERELEASE_LABEL`, but no current source module reads that identifier.
- Copies `_meta/` next to `dist/` so `cf --help` works after `npm i -g`.
- emits separate `index`, lightweight `delegate`, and public `config` entries; the config entry also receives declarations.

## Where to Edit

| Task                            | Location                                                                                                                                                                                                                                                                        |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Add/fix a generated command     | Overlay files in `@cloudflare/forge` — NOT in this repo. Edit forge; Renovate picks up the next tagged release.                                                                                                                                                                 |
| Add a generated-command rule    | `packages/cli/generator/plugin/` — emits handler body, arg shapes, body validation, confirm prompts, etc.; rerun `pnpm generate`                                                                                                                                                |
| New cross-product flag          | yargs middleware in `packages/cli/src/index.ts` (`--zone`, `--profile`, `--quiet`, `--local`, `--persist-to`)                                                                                                                                                                   |
| Hand-written command            | roots under `packages/cli/src/commands/{auth,build,cli,completions,dev,deploy,init,previews}/` plus `schema.ts` and `tools.ts`; generated-tree exceptions under `{access,ai,registrar,d1,observability,tunnels,workers}/`; register every one in `src/commands/hand-written.ts` |
| Hand-written metadata/emit      | per-command `meta.ts`, `packages/cli/src/commands/{hand-written,hand-written-meta,root-commands}.ts`                                                                                                                                                                            |
| `cf init` scaffold / setup      | `packages/cli/src/commands/init/{index,workers,template}.ts`                                                                                                                                                                                                                    |
| `cf dev` discovery / spawn      | `packages/cli/src/commands/dev/{discover,known-impls,spawn}.ts`                                                                                                                                                                                                                 |
| `cf deploy` pipeline            | `packages/cli/src/commands/deploy/index.ts` + `lib/{build-output,deploy-context,deploy-input}.ts`                                                                                                                                                                               |
| Container image build / push    | `packages/cli/src/commands/containers/{build,push}/`                                                                                                                                                                                                                            |
| Auth / OAuth                    | `packages/cli/src/lib/auth.ts`, `packages/cli/src/lib/oauth/`                                                                                                                                                                                                                   |
| `cloudflare.config.ts` settings | `packages/cli/src/lib/project-settings.ts`                                                                                                                                                                                                                                      |
| Global CLI state                | `packages/cli/src/lib/state.ts` (shell-completion and telemetry state under workers-auth's canonical cf config directory)                                                                                                                                                       |
| Help formatting                 | yargs built-in (cf no longer overrides help)                                                                                                                                                                                                                                    |
| `--local` request routing       | `packages/cli/src/lib/{local,local-runtime}.ts`                                                                                                                                                                                                                                 |
| Local-install delegation        | `packages/cli/src/lib/delegate.ts`                                                                                                                                                                                                                                              |
| Output / spinner / errors       | `packages/cli/src/lib/{output,progress,errors,prompt}.ts`, `lib/ui/`                                                                                                                                                                                                            |
| Body parsing / dry-run          | `packages/cli/src/lib/{body-parser,dry-run,resolve}.ts`                                                                                                                                                                                                                         |
| Raw / non-JSON responses        | `packages/cli/src/lib/raw-fetch.ts`                                                                                                                                                                                                                                             |
| Generator logic                 | `packages/cli/generator/plugin/{args,emit,files}.ts`                                                                                                                                                                                                                            |
| Emitted-file shape              | `packages/cli/generator/plugin/files.ts`                                                                                                                                                                                                                                        |
| Request runtime                 | `packages/cli/src/api/` (imported as `#api`); hand-written commands import operations from `#operations/<path>.js`                                                                                                                                                              |
| Lint / format rules             | `vite.config.ts`                                                                                                                                                                                                                                                                |
| Forge / OpenAPI bump            | Forge: Renovate `renovate/forge` PR; OpenAPI: `Update OpenAPI` workflow PR; by hand, edit the Forge version or OpenAPI SHA, `pnpm install`, `pnpm generate`                                                                                                                     |
| Patch a published dep           | `patches/*.patch` (created via `pnpm patch <pkg>`)                                                                                                                                                                                                                              |

## Library Map (`packages/cli/src/lib/`)

| File                  | Purpose                                                                                                                                                                                                                                                                                                                                                                                                |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `auth.ts`             | Token loader: `CLOUDFLARE_API_TOKEN` env (via `@cloudflare/workers-auth` `getAuthFromEnv`, global-key disabled) → cf OAuth token (refreshed). No stored API token, no Wrangler fallback. Also `createCommandClient`.                                                                                                                                                                                   |
| `autoconfig.ts`       | Adapter around `@cloudflare/autoconfig` used by the hand-written init/build/dev setup flows                                                                                                                                                                                                                                                                                                            |
| `oauth/`              | Thin façade over `@cloudflare/workers-auth/cf`: supplies cf's logger and prompt adapters while the shared package owns identity, scopes, callback handling, credential storage, refresh, and keyring support.                                                                                                                                                                                          |
| `context.ts`          | `getAccountId` / `getZoneId` / `getComplianceRegion` runtime resolution                                                                                                                                                                                                                                                                                                                                |
| `state.ts`            | Persists shell-completion and telemetry preferences in `~/.config/cloudflare/state.json`, using workers-auth's canonical cf path and JSON storage                                                                                                                                                                                                                                                      |
| `body-parser.ts`      | Inline JSON `--body` parsing and compacting; generated file handlers use `input-validation.ts` for `--file`                                                                                                                                                                                                                                                                                            |
| `request-headers.ts`  | User-Agent plus `X-CF-CLI-Mode` / detected-agent headers; authentication is owned by the API client/raw-fetch/auth layers                                                                                                                                                                                                                                                                              |
| `runtime-headers.ts`  | Import-free names of the headers `request-headers.ts` sends on every request; the generator omits OpenAPI header parameters with these names, so no command asks for them as flags                                                                                                                                                                                                                     |
| `dry-run.ts`          | `--dry-run` body-preview formatting (`bodyKind: 'json' \| 'multipart' \| 'octet-stream' \| 'none'`)                                                                                                                                                                                                                                                                                                    |
| `errors.ts`           | `handleError`; APIError box; status-level hints (no per-code knowledge in `src/`)                                                                                                                                                                                                                                                                                                                      |
| `output.ts`           | `formatOutput` (silent on null; `✓ <successLabel>` on TTY stderr via `printSuccess`); `--quiet` knob                                                                                                                                                                                                                                                                                                   |
| `progress.ts`         | `withProgress(label, task)` clack braille/timer spinner on stderr; active only for interactive humans with color enabled and no `CF_QUIET=1`                                                                                                                                                                                                                                                           |
| `prompt.ts`           | required text/enum/acknowledgement prompts; sensitivity is explicit OpenAPI/forge metadata, not a name regex; secret-only stdin ingestion; destructive confirmation                                                                                                                                                                                                                                    |
| `session.ts`          | `openSession(version)` — idempotent once-per-process banner emission at interactive invocation startup; prompt helpers call it defensively                                                                                                                                                                                                                                                             |
| `interactive.ts`      | `isNonInteractiveOrCI(output = stderr)` (stdin and `output` TTYs, outside CI; prompts and the spinner use stderr, JSON highlighting passes stdout) / `isCI` (via `ci-info`)                                                                                                                                                                                                                            |
| `telemetry/`          | Opt-out preference and device state, product-agnostic argument/error sanitization, environment probes, lifecycle wrapping, and bounded Sparrow dispatch                                                                                                                                                                                                                                                |
| `raw-fetch.ts`        | `fetchRawBytes` / `writeRawOutput` — bypasses the client's envelope decoding for generated `binary \| text` response kinds (e.g. `cf kv keys get`)                                                                                                                                                                                                                                                     |
| `lazy-command.ts`     | `lazyCommand(command, describe, importer, telemetry)` — wraps a deferred `CommandModule`; telemetry is required or marked as handled by the imported command. **Critical for startup perf** — without it, every invocation pulls in all 178 generated root indexes.                                                                                                                                    |
| `metadata.ts`         | `loadMeta()` loader + types for `_meta/*.json` (complete commands, hand-written provenance, and schemas); `isCommandsMetadata` guard                                                                                                                                                                                                                                                                   |
| `local.ts`            | Dependency-free `--local` lazy runtime loading                                                                                                                                                                                                                                                                                                                                                         |
| `local-runtime.ts`    | Local request rewriting, runtime lifecycle, and explorer dispatch; dynamically imported                                                                                                                                                                                                                                                                                                                |
| `delegate.ts`         | local-install delegation (Wrangler-2 style): global cf re-execs a project-pinned local cf. `CF_DELEGATION` sentinel + `CF_DELEGATION_PID` (global cf's process ID; telemetry counts a run as delegated only when it matches the direct parent, or is absent from an older global cf) + `CF_DELEGATING_CLI_VERSION` (global version, read by telemetry) + realpath self-check + ephemeral-npx/dlx guard |
| `build-output.ts`     | combines `readBuildOutput()`'s root config and `workers.default` from `.cloudflare/output/v1/workers/default/worker.config.json` and converts them into the deploy-helpers/Wrangler config shape (`convertToWranglerConfig` + `normalizeAndValidateConfig`) before deployment; owns `BuildOutputConfigError`, re-exports the package's `BuildOutputError`                                              |
| `deploy-context.ts`   | builds the `DeployHelpersContext` (fetch/logger/confirm/prompt closures) bridging cf auth/UX to deploy-helpers' module globals                                                                                                                                                                                                                                                                         |
| `deploy-input.ts`     | assembles `DeployProps` / `WorkerBuildResult` from build output (module-type mapping, routes, assets)                                                                                                                                                                                                                                                                                                  |
| `dialog.ts`           | cf prompt/dialog adapter shared by hand-written orchestration                                                                                                                                                                                                                                                                                                                                          |
| `cli-types.ts`        | shared yargs argv-shape helpers (`CommonYargsOptions`, `InferArgs`, `RemoveIndex`); modelled on wrangler's `yargs-types.ts`                                                                                                                                                                                                                                                                            |
| `ui/blocks.ts`        | `errorBlock(...)` left-gutter / clack-style block rendering (replaced the old boxen-based `ui/box.ts`); `wrapPlain` per-line wrap                                                                                                                                                                                                                                                                      |
| `ui/banner.ts`        | slim `renderPromptIntro(version)` headline and `formatCommand`; the old gradient/ASCII splash is removed                                                                                                                                                                                                                                                                                               |
| `ui/theme.ts`         | background-neutral semantic colour palette and Chalk wrapper                                                                                                                                                                                                                                                                                                                                           |
| `ui/format.ts`        | one-line `success`, `warning`, and `hint` helpers                                                                                                                                                                                                                                                                                                                                                      |
| `ui/log.ts`           | stderr messages: clack notices (hidden by `--quiet`), warnings and flow lines, each notice or warning optionally followed by copyable commands; not re-exported from `ui/index.ts`                                                                                                                                                                                                                     |
| `input-validation.ts` | Reads files from paths supplied to upload flags; `finiteNumber` rejects non-finite values for number flags                                                                                                                                                                                                                                                                                             |
| `resolve.ts`          | URL templating (path-param substitution), `isId`, `isValidDomainName`                                                                                                                                                                                                                                                                                                                                  |

## Critical Invariants

### `src/` is product-agnostic

Outside the documented hand-written command exceptions and universal global resolver below, `packages/cli/src/` MUST NOT contain hard-coded API product names (d1, dns, zones, etc.) or product-specific behavior. `src/index.ts` loops over `generatedCommands` (each entry a lazy shell that imports its product's index on demand). Adding a new API product requires zero changes here — it's defined in forge's overlays and re-generates automatically.

Practical extensions of this rule:

- **No per-code error mapping.** `errors.ts` does status-level hints
  (`401 → cf auth login`, `403 → check permissions`) only. A hand-written
  command that has ruled out a permissions problem may call
  `omitPermissionHint()`; today only Worker uploads do, for the Workers
  limit error (10037). Don't match API message text. Per-code hints stay
  forge-side via overlays because the API itself is the source of truth
  for error text.
- **Limits and confirmations** live in forge or in the OpenAPI
  spec itself. The body schema's `maxItems` (surfaced as `opInfo.maxItems`)
  validates array bodies; destructive non-DELETE ops opt in
  via `x-forge-require-confirmation: 'This operation …'`. The
  generator's emitter is generic; forge supplies the per-method values.
- **Universal zone resolution** is an intentional cross-cutting exception.
  Global `--zone` accepts an ID or domain name; `context.ts` delegates names to
  `resolve.ts`, which validates the domain and calls `client.zones.list()` for
  the selected account. Keep this exception contained in those global
  context/resolution helpers.
- **Worker-name flag** (`--worker`, with `--script-name` and `--worker-id` as aliases) is a
  generator-side product-scoped affordance, selected by
  `resource === "workers"` in argument derivation. Generated `workers get` and
  `workers delete` also accept the Worker as a positional argument. Add similar scoped checks
  rather than spreading product names.
- **Product-specific hand-written commands are documented exceptions.** Three
  shadow generated leaves. Two exist because the request body's real schema sits behind a sibling
  endpoint rather than in the spec:
  `cf ai run` (per model, from `/ai/models/schema`) and
  `cf registrar registrations create` (per TLD, from
  `/registrar/extensions/{name}`, where the extension has to be derived
  from the domain). A generated command can only offer the union of a few
  shapes, accurate for none. Containment rules, the price of the
  exceptions:
  - Each lives in one directory under `src/commands/` plus one `leafOverride`
    entry in the central `src/commands/hand-written.ts` registry.
  - The generic half is product-agnostic: `lib/schema-flags.ts` (JSON
    Schema → flags, help, validation) and `lib/schema-cache.ts` (per-key
    TTL cache) know about JSON Schema and caching, not about models or
    domains. Only the wiring — which endpoint, how to derive its key — is
    per-command.
  - Each carries a drift guard in `src/__tests__/`, because a hand-written
    command no longer tracks the spec.
  - `cf workers versions create` is the third leaf override. It substitutes the
    Build Output upload workflow for the generated request-body handler; it is
    not a runtime-schema example.
  - `cf workers check` is a hand-written leaf added to the generated Workers
    tree.
    It runs the standard build unless `--prebuilt` is passed, then profiles the
    default (or `--worker`-selected) Build Output Worker locally; there is no API
    operation to derive it from.
  - `cf workers types` is a hand-written leaf added to the generated Workers
    tree. It is a bounded source-config exception: it validates the Worker in
    the nearest `cloudflare.config.ts` and generates
    `.cloudflare/types/index.d.ts`. `cf init` reuses its generator
    (`generate.ts`) for a project it has just created and installed.
  - The directory forms of `cf deploy`, `cf previews deploy`, and
    `cf workers versions create` are another bounded source-config exception.
    They reuse an optional assets-only Worker definition while producing Build
    Output, and reject configured entrypoints or Containers because those
    require a delegated build.
  - `cf containers build` and `cf containers push` are hand-written leaves
    added to the generated Containers tree. They wrap the shared Container
    Docker and registry helpers; there are no OpenAPI operations for local
    image build or push orchestration.
  - `cf tunnels quick-start` and `cf tunnels run` are hand-written leaves
    added to the generated Tunnels tree. They run the cf-managed cloudflared
    binary; quick tunnels have no API operation, and running a named tunnel is
    process orchestration rather than an API call. Keep their implementations
    in `src/commands/tunnels/`.
  - Process-backed `cf access` workflows are hand-written leaves added to the
    generated Access tree. They delegate local browser, token, and proxy work
    to the cf-managed cloudflared binary.
  - The separate `d1/migrations` and `workers/triggers` subgroups are added
    product-specific exceptions rather than shadowed leaves. They implement
    filesystem bookkeeping and Build Output trigger orchestration absent from
    one-shot OpenAPI operations.
  - Generalising runtime-schema lookup into a forge annotation waits for **four
    or more** examples; too few and the annotation gets fitted to one case. A
    third runtime-schema entry is fine, a fourth means stopping to design it.

### Lazy command registration

Each generated top-level root and each hand-written root is registered via `lazyCommand` (`src/lib/lazy-command.ts`). The outer shell exposes only the `command` + `describe` strings yargs needs; selecting a root dynamically imports its root module/chunk. Within that selected generated root, index files statically import and register the full subtree. Without the outer lazy boundary, `cf --help` / `cf --version` / any command would eagerly load every generated root, the complete command catalogue, the API client, and every helper.

Vite+ Pack preserves those dynamic root imports as code-split chunks (and may factor shared dependencies into additional chunks), so do not assume a strict one-chunk-per-root correspondence. Don't reintroduce eager top-level imports of `_generated/index.ts` from anywhere besides the lazy shell registration in `src/index.ts`.

### Generator output (DO NOT EDIT)

- `packages/cli/src/commands/_generated/` — yargs modules, `_operations/`
  operation literals, and `_meta/` JSON

Tracked in git and never safe to patch by hand. Every `pnpm generate` cleans, rewrites, and Vite+-formats `_generated/`. Make changes in Forge's OpenAPI or in the generator plugin (`packages/cli/generator/plugin/`), then regenerate and commit the resulting artifacts.

GitHub collapses `_generated/` by default because it is marked `linguist-generated`, but AI reviewers must still review every changed file there.

Shell-completion scripts are no longer generated — `cf complete`
(`@bomb.sh/tab`) reads `_meta/commands.json` at runtime.

### OpenAPI compatibility overlay

`generate.ts` applies `generator/cli-compat.overlay.yaml` to both downloaded
and `OPENAPI_BUNDLE` inputs before audience filtering and Forge
normalization. The file follows the
[OpenAPI Overlay 1.1 specification](https://spec.openapis.org/overlay/v1.1.0.html):
ordered JSONPath targets with standard `update` and `remove` actions. The
installed `@cloudflare/forge` CLI (`forge openapi overlay`) validates the
overlay and applies it, keeping the overlay engine aligned with the one
`forge generate` consumes downstream. Unresolved `$ref`s are caught by
`forge generate`, not here.

Fix annotation issues upstream in OpenAPI or Forge by default. The local overlay
is a last resort for exceptional, temporary compatibility fixes. Any new action
requires a strong justification beside the action and in its PR: concrete user
impact, why an upstream fix cannot be consumed in time, a linked upstream issue
or PR, and a precise removal condition. Existing actions are not precedent, and
unblocking generation or making tests pass alone does not justify another patch.

Each justified action also needs a source precondition in
`generator/cli-compat-guards.ts` and a regression test. Overlay actions allow
unmatched targets, so the guards check operation identities, body field types,
and upstream annotations before applying any changes. Remove an action and its
guard together when the pinned OpenAPI supplies the fix.

### Source config access is command-scoped

Normal cf startup and generated API commands read only `accountId` and
`complianceRegion` from the default export in `cloudflare.config.ts`, with one
bounded API exception: when a target Worker is omitted, API-backed `cf workers`
commands use `worker.name` from the nearest config, evaluated with `--mode`.
`context.ts` / `project-settings.ts` implement this fallback through the existing
generator Worker-name helper. The shared loader validates the config on this
path and surfaces load or validation failures. An explicit positional Worker or
`--worker` (including its aliases) skips this lookup. Unrelated API commands
keep Worker and Container validation lazy.

The fallback announces its source on stderr unless `--quiet` is set. Destructive
confirmations include the resolved Worker name even under `--quiet`; only
`--force` bypasses confirmation. Missing config or a config without a Worker
produces a missing-name error mentioning both `--worker` and `worker.name`.

Project resource config is otherwise the dev-server impl's domain. Other source
Worker validation is limited to type generation, assets-only directory
uploads, and detected static-site builds. `cf workers types` loads and
validates the Worker definition to generate declarations; `cf init`
reuses that generator for a project it has just created and installed.

Supplying `[directory]` to `cf deploy`, `cf previews deploy`, or
`cf workers versions create` invokes the shared
`src/commands/deploy/static-assets.ts` helper. It loads and validates the nearest
`cloudflare.config.ts` when present, reuses its account settings and Worker
definition, and rejects configured Worker entrypoints or Containers. If no Worker
is configured, it derives a Worker name from the project and uses the default
compatibility date. The helper writes assets-only Build Output without a
delegated build, recording `--mode` and Preview context, before the command
continues through the normal Build Output upload path. Without `[directory]`,
these commands consume Build Output from a delegated build or `--prebuilt`.
`cf build` also calls the helper after building a site that autoconfig detects
as static, unless the config has a Worker entrypoint or Containers.
When autoconfig detects legacy Pages Functions alongside root static assets,
unattended `cf deploy` builds stop before setup and print migration guidance.

Autoconfig owns the dev/build command choice, including Vite versus Vite+.
For a single client-rendered Angular CLI application, autoconfig selects
`ng serve` and `ng build` and reads the browser output directory from
`angular.json` (default `dist/<project>/browser`). Setup enables single-page
application routing without editing the Angular workspace. This requires a
root `index.html`. Autoconfig skips this setup for localized or server-rendered
builds, multi-project workspaces, and projects with an existing Wrangler Worker.
When autoconfig selects a static-only build command, `cf dev` and `cf build`
reject a Worker entrypoint or Containers in `cloudflare.config.ts` before
running the framework command.
Autoconfig reports command-readiness problems as data so inspection can recognize
configured projects before dependencies are installed. cf raises those problems
before executing a development or build command. Autoconfig owns the minimum
Vite plugin version (`^2.0.0`).
Pages detection and migration checks take precedence over native fallbacks.
Other unsupported frameworks can use a native fallback after the project has
been configured for cf; their automatic setup restrictions still apply.
Autoconfig validates plugin compatibility for eligible cf projects that declare
the plugin. When neither framework command is detected, it returns the installed
native executable in `devCommand` / `buildCommand`. cf executes those commands using the same
argument forwarding, environment, signals, and exit handling as other framework
commands. Vite evaluates its own configuration, including dynamic plugin arrays
and custom config files. If a Vite build succeeds without Build Output, cf hints
that the Vite config should include `cloudflare()`. On POSIX, framework commands
run in a separate process group so
shutdown signals also reach tools started by launchers such as `vp`. Windows
keeps console Ctrl+C delivery and terminates the command tree for SIGTERM.
On POSIX, a second interrupt forces termination, and terminal closure forwards
SIGHUP. With inherited terminal streams, global-to-local cf delegation relies
on the terminal's SIGINT delivery to both CLIs, so one Ctrl+C does not trigger
escalation. Non-interactive delegation relays SIGINT, and SIGTERM is always relayed.
A synchronous exit hook makes a best-effort attempt to stop an active
command tree if cf exits before shutdown completes. SIGKILL of cf itself cannot
run cleanup; cf does not start a supervisor process.
Bare commands prepend autoconfig's ordered `nodeModulesPaths`, from the
application's `node_modules/.bin` through its validated workspace root, and retain
the inherited PATH. This supports hoisted workspace toolchains without adding
unrelated parent installations. The shared build
path supplies `CLOUDFLARE_PREVIEW_BUILD` for Preview deployments. Delegate discovery
is reserved for the Wrangler implementation. Binding defaults
remain unchanged. To explicitly disable remote bindings, configure
`cloudflare({ remoteBindings: false })` in the Vite configuration; the internal
Vite delegate's `--local` flag is no longer available.

This keeps Worker-definition validation lazy: `cf dns records list` cannot fail
merely because a binding field in the configured Worker is invalid. Loading
account settings still evaluates the TypeScript module and default config
wrapper, so syntax, import, and
top-level runtime errors can surface.

What cf DOES read:

- **Account settings from `cloudflare.config.ts`'s default export** for project
  account and compliance-region defaults.
- **`worker.name` from `cloudflare.config.ts`** for API-backed `cf workers`
  commands when the target Worker is omitted. This lookup uses the shared
  config loader and validates the config, including Worker and Container
  definitions, with the current `--mode`.
- **The Worker definition from `cloudflare.config.ts`** when running
  `cf workers types`, including its compatibility date and flags for runtime
  type generation; when `cf init` generates types for the project it just
  created; or when an assets-only directory workflow produces Build Output for
  `cf deploy`, `cf previews deploy`, or `cf workers versions create`, or
  `cf build` does so for a detected static site.
- **The `containers` field from `cloudflare.config.ts`** when the Worker-name
  fallback validates the config, or when an assets-only directory workflow or
  a detected static-site build checks that no Containers are configured.
- **`~/.config/cloudflare/state.json`** records the shell-completion tip and
  telemetry preferences. Owned by `lib/state.ts`.
- **`.cloudflare/state/v3/` next to the nearest `cloudflare.config.ts`** stores
  the project's Miniflare resources for `--local`, matching the Cloudflare Vite
  plugin's default for `cf dev`. `--persist-to` overrides it and is required
  outside a project.
- **Build Output under `.cloudflare/output/v1/`** for `cf build`, `cf deploy`, `cf previews deploy`, `cf workers versions create`, `cf workers check`, and `cf workers triggers deploy`. A required top-level `config.json` carries `buildContext`, optional account `settings` (`accountId`, `complianceRegion`), and an optional `producer` (cf records its own name and version); readers reject output in the older v0 format; Worker directories contain `worker.config.json` and at least one of `bundle/` or `assets/`; Container directories contain `container.config.json`. The output Worker config has output-only manifest fields and no source entrypoint. `@cloudflare/build-output-utils` accepts additional Worker directories; `cf deploy`, `cf previews deploy`, `cf workers versions create`, `cf workers triggers deploy`, and `cf workers check` select one by configured name with `--worker <name>`, otherwise cf consumes the required `workers.default`. Always use `readBuildOutput()` rather than composing paths by hand. When `CLOUDFLARE_CI_OVERRIDE_WORKER_NAME` is set, `cf deploy`, `cf previews deploy`, `cf workers versions create`, and `cf workers triggers deploy` deploy the selected Worker under that name and warn if it differs from the configured one. Workers Builds sets it to the connected Worker, as `WRANGLER_CI_OVERRIDE_NAME` does for Wrangler. Only the deployed name changes; bindings that name the configured Worker keep their targets. `cf deploy` and `cf workers versions create` also check the deployed Worker's tag against `CLOUDFLARE_CI_MATCH_WORKER_TAG`, the equivalent of `WRANGLER_CI_MATCH_TAG`.

What cf does NOT read:

- The `worker` field outside the Worker-name fallback, type generation,
  assets-only directory workflows, and detected static-site builds, or the
  `containers` field outside the name fallback, assets-only directory
  workflows, and detected static-site builds.
- Source resource config for generated API commands outside the Worker-name
  fallback.
- `package.json` worker config (none exists today; reserved for
  the future).
- Source binding manifests, durable-object class lists, and trigger lists for
  API requests. The name fallback validates the config but consumes only the
  Worker name. The assets-only directory workflows and detected static-site
  builds can consume the source Worker definition; other project workflows
  consume Build Output.

Outside the explicit Worker-name fallback, type-generation, and assets-only
artifact-production workflows, if a feature seems to require cf to parse the
source config, that's a signal to push it elsewhere — usually to the
local-explorer API or to a forge
annotation. Local mode is the worked example: `--local`
derives resource identity from the request URL and sends the request to a
cf-spawned Miniflare local-explorer instance over shared persisted state. It
does not read the project's binding declarations. With `--dry-run`, it sends
no request to that state: a throwaway, isolated explorer instance answers only
whether it routes the method and path, so the preview shows the explorer path
and state directory, and endpoints without a local equivalent fail as they do
in a real run.

Miniflare v5 owns development registry resolution. cf supplies no registry path
to its local runtime and does not inject or translate registry environment
variables for delegated project commands. The default is
`<Cloudflare config directory>/dev-registry/v5`; set
`CLOUDFLARE_DEV_REGISTRY_PATH` to override it. cf no longer interprets
`CLOUDFLARE_REGISTRY_PATH`. Exported variables are inherited unchanged by project
tooling, which owns any legacy variables it supports. Current Wrangler retains
its legacy default, so cf, Vite v2, and compatible Wrangler processes need the
same canonical override to share a registry when mixing those tools.

### Module Workers only

cf supports only ES module Workers. The service-worker format
(`addEventListener("fetch", …)`, no default export) is deprecated
(see [Migrate to module Workers](https://developers.cloudflare.com/workers/reference/migrate-to-module-workers/))
and unsupported. Do not design for it or flag service-worker regressions in
review; for example, module upload names do not need to match the
`__<sanitised name>` globals Wrangler's service-worker bundles expect.

## Generator Conventions

How the generator turns forge methods into yargs commands. Important
to know before editing `generator/plugin/`.

### Path-param routing

- The **last** non-account/zone path param of the URL is the **subject**
  → emitted as a positional `<name>`.
- All earlier path params (containers) are demoted to required `--flag`s
  with `demandOption: true`.
- `list` and `bulk-*` operations have **no subject** — every path param
  becomes a `--flag`.
- `account_id` / `zone_id` are never positional — `account_id` is
  resolved via `getAccountId` (local mode substitutes `LOCAL_ACCOUNT_ID`), `zone_id`
  reuses the global `--zone` flag.
- A `{account_or_zone}/{account_or_zone_id}` path pair is one command, not
  two: it runs against the account unless `--zone` is passed, and
  `CLOUDFLARE_ZONE_ID` is ignored. Its help says so (`ACCOUNT_OR_ZONE_HELP`).
  `--dry-run` shows the chosen scope; like other generated dry runs, it makes
  no request, so a zone name stays a name in the previewed path.
- `paramOverride.positional: true` (forge schema) only promotes
  top-level body fields to positionals — does NOT affect path params.

### Subject = positional + arg shape

- Each generated handler receives `args: <Op>Args` (a generated type
  with all flags + positional). Positional name is the param's
  `apiFieldPath[0]` lowercased.
- `--body` is emitted for almost every request-body operation, including as an escape hatch alongside derived per-field flags. Explicit `--file` is much narrower: it appears on eligible binary, multipart, and other non-JSON upload paths (48 current leaves), not every operation with a body. Non-JSON binary content sends raw bytes with `Content-Type: application/octet-stream`.
- For a root `anyOf` of objects, the generator exposes fields with a compatible flag mapping across alternatives. It does not infer flag conflicts or inject schema defaults. The assembled JSON must match at least one projected alternative; the API still validates constraints not preserved by Forge. `--body` bypasses flag validation and remains the only form for incompatible mappings.
- Multipart endpoints get **per-field flags** if the schema is
  introspectable: `--metadata`, `--creator`, etc. (`extractMultipartFields`
  returns `{fields, payloadField}`). The payload field detection
  precedence is `$ref`-matches-octet-stream → `format: binary` →
  literally named `file`. Endpoints with dynamic keys
  (worker-assets-upload) fall back to `--body`.
- Body-required commands without `--body` and without per-field flags
  fail with a clear "--body is required" error instead of an opaque
  EOF API error.
- Per-field-flag `demandOption: true` is suppressed when `--body` is
  also supported. The handler enforces required fields.
- Required body positionals remain mandatory when `--body` is supplied, even
  when the JSON contains the same fields. Body positionals merge into JSON
  `--body` input; conflicting values fail before authentication or a dry-run
  preview.
- Array-typed body and query params (e.g. KV bulk-get's `--keys`) emit
  `type: "string", array: true` so users can do `--keys k1 k2` or repeat
  the flag. Query serialization follows the operation's `explode` setting.
- Generated API commands show defaults for optional inputs in help and
  metadata only. Requests omit absent optional fields, and required inputs
  still need an explicit value. CLI-only flags retain their own defaults.

JSON-valued array and map flags include a shallow `Shape:` sketch in help and
metadata, including `cf schema`. Sketches use wire keys, scalar types, literal
enum choices, and `?` for optional keys. Enum literals longer than 60 characters
are represented by their value type. Required keys precede optional keys.
Array wrappers reveal the first object
level; nested objects become `{...}`. Objects show up to five fields, unions and
enums up to three alternatives, and intersections up to three members, with
`...more` marking omissions and a bounded display length. Equivalent rendered
alternatives and empty object intersection
members are simplified, and nested compositions of the same kind are flattened.
Read-only properties are omitted from request sketches, including properties
marked required in shared request/response schemas.
Top-level nullable wrappers are omitted because
the flag parsers require an array or object; nested nullable values remain visible. These
are schema sketches rather than copyable JSON examples.

Nested tagged unions are validated after per-field flags are assembled into
the request's wire shape, before sending or showing a dry-run preview. The
checks preserve enclosing union alternatives. Explicit `--body` input bypasses
these projected union checks so callers can supply shapes the flags cannot
represent; the API validates the supplied body.

Read-only properties are ignored in requests, including properties marked required
in shared request/response schemas. They are omitted from input flags, prompts,
and validation messages; supplied values are left to the server without local
validation. This is intentional: API teams reuse response shapes and expect
server-provided read-only fields to be ignored in requests.

### File inputs

Ordinary flag values preserve a leading `@` literally. To read a value from
a UTF-8 file instead, append `:file` to a long option name, for example
`--body:file request.json` or `--body:file=request.json`. Relative paths are
resolved from the working directory. Text is preserved verbatim; JSON options
still expect JSON. For statically defined multi-value options, repeat the
suffixed option with one path per occurrence. Runtime-schema options (such as
model input flags for `cf ai run`) accept one file per option; put array values
in that file as JSON. Do not mix literal and file-based values for the same
option. Positional arguments, options that already take a file or directory
path, and early startup flags (`--help`, `--version`, `--quiet`) do not support
the suffix.
Commands that forward unknown options (`cf dev` and `cf containers ssh`) do not
interpret `:file` and forward it verbatim. The exception is `cf dev --local:file`,
which is rejected because `cf dev` does not support `--local`.

Generated and hand-written builders declare options with `commandOptions`.
Ordinary options support `:file` automatically. Set `allowFile: false` for
options that already take paths or must be read before command parsing.
The helper registers hidden companions when the invocation uses the suffix.
Yargs parses the companions and supplies aliases and defaults, so an explicit
inline value conflicts with `:file` but a parser default does not. A
pre-validation step loads the values before the normal coercions and checks.

Binary multipart field flags take plain file paths. Each part preserves the
file's bytes and uses its basename as the filename. Array flags accept
multiple paths, as in `cf ai to-markdown --files first.html second.pdf`.
Use `--file <path>` for the primary payload.

### Hand-written command directories

`src/commands/hand-written.ts` is the single registry for root commands,
generated-parent presentation overrides, leaf overrides, added leaf commands,
and subgroups. It is plain, typed data that imports nothing, because the
generator plugin bundles it. A root command's lazy loader and telemetry go in
`src/commands/root-commands.ts`, keyed by its `dir`; the compiler requires
exactly one entry there per registered root. `src/index.ts` derives its lazy
root shells from the two; the generator plugin splices the non-root kinds into
generated product trees, with their `meta.ts` sidecars.

**Root command** (`kind: "root"`) — registered directly at `cf <name>` rather
than inside a generated product. A root may itself be a leaf (`build`, `dev`) or
own a command tree (`auth`, `cli`, `docs`); `root` describes its placement, not its
shape.

`cf docs search` is a hand-written root workflow using the documentation
website's public AI Search endpoint, outside the platform API/SDK. It needs no
Cloudflare credentials and returns ranked JSON page metadata. Agents fetch
returned URLs with `Accept: text/markdown` to read complete pages.

**Leaf override** (`kind: "leafOverride"`) — the spec _does_ describe the
operation, but not well enough for a generated command to be useful. The
generator keeps deriving the operation's identity (path, verb,
operationId) and a `meta.ts` sidecar overrides only usage/flags/prose;
the generated index imports the implementation from `#commands/<dir>`
instead of its generated sibling. `ai/run` and `registrar/registrations/create`
have bodies whose real schema sits behind a sibling endpoint. `workers/delete`
checks for Container applications linked to production Durable Object namespaces
owned by the Worker, then either warns or deletes them after the Worker deletion
succeeds. Interactive users can confirm the cleanup separately; scripts opt in
with `--delete-containers`. `--force` only bypasses confirmation. A failed lookup
warns for a Worker-only deletion and aborts an explicit cleanup so it can be retried
before ownership information is lost. `--dry-run` reports the requested cleanup
without contacting the API.
Each overridden leaf needs a spec drift guard in `src/__tests__/`.

**Leaf command** (`kind: "leaf"`) — adds an executable workflow directly to a
generated product. Use it for local work or orchestration that spans API calls.
Its `meta.ts` carries one complete `CommandMeta`. Examples include
`workers/check`, which profiles a local Build Output Worker;
`workers/types`, which generates types from source config;
`tunnels/quick-start` plus `tunnels/run`, which run cloudflared; and the
process-backed Access leaves.

**Generated-parent override** (`kind: "parentOverride"`) — changes only the
description and visibility of an existing generated product root. It does not
replace generated commands or their implementations. The Access entry exposes
the previously hidden generated root because process-backed leaves now give it
a supported public command surface; its API leaves remain spec-derived.

**Sub-group** (`kind: "subgroup"`) — there is **no** matching one-shot spec
operation at all, so a whole tree is _added_ to a product's index rather than
replacing anything. Nothing can be derived, so `meta.ts` carries a
complete `CommandMeta[]`, one per leaf. Current entries: `d1/migrations` and
`workers/triggers`.

Reach for a sub-group only when the work genuinely is not an API
operation. `d1 migrations` is a filesystem walk plus N calls to one endpoint,
ordered and bookkept by rules OpenAPI cannot express; Workers trigger deploy
builds a project and applies routes/crons from Build Output. Neither exists
merely because a spec happens to be thin.

Generalising the runtime-schema pattern into a forge annotation is deliberately deferred until there are four or more such examples. That threshold does not combine unrelated Build Output or migration workflows.

`cf init [directory]` is the single explicit setup entry point; there is no separate `cf setup` or `cf workers setup`. It creates or sets up a Workers project and has no product subcommands, because a subcommand such as `cf init workers` would take that name away from the `[directory]` positional. Another product's initializer would use a flag, such as `cf init --product <product>`, or its own command, such as `cf <product> init`. When the directory is omitted, cf asks for it (defaulting to the current directory); non-interactive runs must pass one, such as `.`. cf shows the absolute target directory (hidden by `--quiet`) before the package-manager choice or autoconfig, and every successful run ends with a `Next steps` list led by `cf dev` (`npx cf dev` when cf itself ran through `npx` or `pnpm dlx`). A missing directory, an empty directory, or one containing only `.git` receives the hello-world Worker scaffold (`cloudflare.config.ts` with a `WORLD` text binding, `vite.config.ts`, `vitest.config.ts`, `src/index.ts`, `test/index.test.ts`, `tsconfig.json`, `package.json`, `.gitignore`, plus `pnpm-workspace.yaml` for pnpm or `.yarnrc.yml` for Yarn) built on the `@cloudflare/vite-plugin` v2 (`^2.0.0`) without Wrangler; dependencies are installed by default with a prompted or `--package-manager` choice. After a successful install, cf generates `.cloudflare/types/index.d.ts` through `commands/workers/types/generate.ts`, the generator behind `cf workers types`; a failure there is a warning, not an error. The template's `typecheck` script runs `cf workers types && vp check --no-fmt --no-lint`, and its `tsconfig.json` includes `.cloudflare/types`. Any other non-empty directory with a project cf can detect gets the same setup that `cf dev` and `cf build` run implicitly (`prepareProject`): a Wrangler config is migrated first if the user agrees, and other projects are set up with autoconfig. When the migration doesn't run, or no project is detected, `cf init` stops with an error that says what to run instead. `prepareProject` changes into the project while setup runs, because some of autoconfig's framework steps still install packages and run commands in the process working directory. Tunnel log streaming is the process-backed `cf tunnels tail` command; the generated tail-create API command only creates a tail descriptor.

New projects list `<package-manager> run check` between `cf dev` and `cf deploy`.
The script regenerates Worker types and runs `vp check` with the Workers preset
from `@cloudflare/oxlint-config/vite-plus`. Existing projects keep their own
checks and don't get this step.

When autoconfig generates `cloudflare.config.ts` for an existing project, it also
creates a missing package manifest or TypeScript config, adds missing `dev` and
`build` scripts, and installs the required tooling. It preserves existing scripts
and compiler settings. `--no-install` and `--package-manager` apply only to the
new-project scaffold; existing projects use autoconfig's package manager detection.

cf does not support OpenNext builds: OpenNext's Worker output is not Build
Output v1. To use cf with an OpenNext project, follow the
[migration guide to vinext](https://vinext.dev/docs/getting-started/migrating-from-opennext).
`cf deploy --prebuilt` validates the supplied artifact without running project
detection or setup. To deploy a static Next.js export, pass its built directory
directly, for example `cf deploy out`.

Hand-written commands with no generated parent (`auth/`, `build/`, `cli/`,
`completions/`, `dev/`, `deploy/`, `init/`, `previews/`, plus top-level
`schema.ts` and `tools.ts`) are `kind: "root"` entries and must not collide
with a generated product name.

A command may take positional arguments or have subcommands, but not both.
yargs runs a subcommand whenever the first positional matches its name, so
each subcommand would take a value away from the positional. Generation fails
when any command's metadata, or a root's registry `command` string, declares
a positional for a command that has subcommands.

Generation merges every hand-written leaf into the complete `_meta/commands.json` consumed by completions and tools. Generation additionally emits `_meta/hand-written-commands.json`, repeating only executable entries with their `root` / `leafOverride` / `leaf` / `subgroup` provenance and source directory. Presentation-only `parentOverride` entries do not represent commands and are not emitted there.

`cf dev --usage` (experimental) lives in `src/commands/dev/usage/`. cf runs no Workers, so it sets `CLOUDFLARE_USAGE_PATH` (default `~/.config/cloudflare/usage/`, shared by every cf dev session) and dev servers append v1 NDJSON usage events (`{"v":1,"worker","meter","quantity"}`) to a per-process `*.ndjson` file there; `usage-event.ts` is the protocol contract. cf owns the usage catalog (`meters.ts`: each meter's product, operation and unit; unknown meters are shown by name), aggregation, the framed table it prints to stderr every 10 s while usage changes and on exit when it changed since, and the JSON report `--usage-report <path>` writes on exit (`report.ts`, versioned). Meters count what actually happened (calls, requests, messages, rows, keys, ms); keep them that way rather than converting them into derived units. Scripted workloads belong in tests with `@cloudflare/test-server`, not in `cf dev`. Miniflare is the producer (its usage collector, enabled by the same `CLOUDFLARE_USAGE_PATH`), so every Miniflare-based dev server reports without its own wiring. Meter names (`<product>.<operation>`) are a cross-repository contract: add new ones freely, never rename them.

Container SSH is a bounded hand-written leaf in `src/commands/containers/ssh`, registered in `hand-written.ts`. It adapts cf authentication to the same `@cloudflare/containers-shared` SSH options and transport used by Wrangler.

`containers/images/list` and `containers/images/delete` are hand-written leaves
registered with parent `containers/images`. They use the shared registry image
operations from `@cloudflare/containers-shared`; cf supplies authentication,
confirmation, and JSON output. Added leaves can target existing nested generated
groups through slash-separated parent paths. Keep their sidecars and collision
guards in sync. The image commands use the released
`@cloudflare/containers-shared@0.20.3` package.

### Deprecation

Methods with deprecated Forge availability are omitted from the command tree
unless their `x-fern-audiences` explicitly includes `cf-cli`.
For a non-breaking rename, mark the old alias with `x-fern-availability: deprecated`
and `x-fern-audiences: [cf-cli]`. The old alias is omitted from `cf cli search`;
running it warns on stderr before continuing. Empty groups are pruned, but operation
modules are still emitted for skipped methods.

Deprecated query parameters, headers, and JSON request-body fields remain accepted
and show yargs' `[deprecated]` marker in command help. This includes body
positionals. Deprecation can come from the field itself or its inline or
referenced schema. A deprecated body object marks its flattened children. A
flag shared by union variants is deprecated only when every variant declaring its field
marks it deprecated. Generated argument and option metadata includes
`deprecated: true` for these inputs. For URL path parameters, cf uses the
field-level deprecation status supplied by Forge. Forge marks required path
parameters as current.

### Confirmation, force, body limits

- DELETE operations get a `confirmDelete` prompt unless `--force` is passed. `--quiet` never confirms a destructive action. Agents and non-interactive/CI contexts get an error with a `pass --force` hint instead of a prompt.
- `--force` / `-f` is auto-emitted for DELETE ops that don't already
  have a forge `force` flag (cascade-delete semantics override).
- Forge `x-forge-require-confirmation: 'This operation …'`
  (`method.requireConfirmation`) extends the delete-confirm
  treatment to destructive POST/PUT operations whose API verb
  doesn't match the semantic (e.g. `cache zone-purge`,
  `queues purge`, `cf workers-builds triggers purge-cache`, slurper-abort, vectorize
  metadata-index drop, zero-trust device revokes, etc.). Generator's
  `isDelete` predicate honours the annotation. Spinner and success labels
  follow the HTTP method independently: PUT/PATCH use "Updating" / "Updated",
  DELETE uses "Deleting" / "Deleted", and confirmed POST actions use neutral
  "Processing" / "Done" labels. Read-shaped and validation commands retain
  their specific labels. Required `--body` input is checked before confirmation.
  The annotation value is a "This operation …." sentence surfaced
  verbatim in the prompt instead of the generic "This permanently
  deletes the resource. Continue?" fallback.
- An OpenAPI body-schema `maxItems: N` on an array-typed JSON request body
  (surfaced as `opInfo.maxItems`) rejects arrays larger than N before sending
  the request. The limit applies to `--body` during both execution and
  `--dry-run`. With `maxItems: 0`, the only valid array is empty. Commands send
  each accepted body in one request. No automatic batching is inferred from
  schema limits.

### Strict yargs

`yargs.strict()` handles unknown flags. There are no pre-yargs
allowlists — yargs is authoritative. Keep it that way.

### Output

`formatOutput` is silent on null/undefined responses (the client unwraps
`result`; null = `{success: true, result: null}`). Prints
`✓ <successLabel>` on stderr when TTY. For structured output it unwraps list
envelopes, pretty-prints JSON to stdout, and syntax-highlights when color
is supported. Non-empty `result_info` metadata is printed as a plain
`result_info: {"cursor":"...","total_count":101}` line on stderr, including
when stderr is redirected. This preserves stdout's payload shape for `jq`
and other consumers. `--quiet` suppresses the metadata notice. Both the client
and `requestApi` retain metadata for object results alongside the payload,
without adding fields to it; `formatOutput` reads it through `getResultInfo`.
Command clients log `messages` from successful JSON API envelopes as warnings
on stderr before returning the result, including under `--quiet` and when the
result is null. Failed envelopes keep their messages in the error report.

For binary or non-JSON-shaped responses (KV values, R2 object bytes,
signed-URL downloads), the generator derives
`outputKind: 'binary' | 'text'` from response MIME types. It emits a code
path that bypasses the client's response decoding and uses
`fetchRawBytes` / `writeRawOutput` from `lib/raw-fetch.ts` to write
the body verbatim to stdout. `--text` flips `binary` endpoints to UTF-8 decoded
mode at runtime; `text` endpoints decode by default.

In JSON mode, identify rate-limit failures by `error.kind: "api"` and
`error.status: 429` in the final stderr record. The nested `error` object
contains `errors` and `messages`; each API entry carries its
`code` and/or `message` when available. For API client errors with no structured
entries, `message` carries a bounded text diagnostic. Optional fields are
omitted when unavailable: `retryAfter`, `rateLimit`, and `rateLimitPolicy` are the original
header values; `retryAfterMs` is the normalized delay from valid `Retry-After`
seconds or an HTTP date, not the CLI's local backoff. `requestId` and `cfRay`
carry correlation headers. `attempts` counts sends for the failed request,
including the initial send. The deploy library only exposes a subset of these
fields. Stdout and the nonzero exit status are unchanged. On a terminal,
stderr instead explains whether the server provided a retry time.

Remote API commands automatically retry HTTP 429 only for bodyless `GET` and
`HEAD` requests. There are at most two additional attempts and ten seconds
of cumulative backoff per request, separate from request timeouts. A delay
longer than the remaining backoff budget returns the latest 429 without
retrying early. `Retry-After` takes precedence, then the longest reset among
exhausted `Ratelimit` quotas, then the legacy `X-RateLimit-Reset` and finally a
jittered local backoff. Neither quota policy windows nor local backoff are
reported as `retryAfterMs`. Set `CLOUDFLARE_API_RETRY=0` when an external caller
owns retries. Local mode, credential discovery, and deploy-helper policy are
unchanged; mutations are never replayed by this policy.

### List pagination (intentional divergence)

`cf <product> list` returns a single API page. cf does NOT
auto-paginate today — callers receive truncated results when a
resource has more than the API's default per-page limit. This is a
**deliberate divergence** from Wrangler's many auto-paginating or explicit
all-pages commands, though Wrangler itself is not uniform and some commands
also return one page.

Closing the gap is future work, gated on a forge annotation
(`x-forge-list-pagination`) so the generator can emit a paginated
loop only for ops that opt in. Until then, callers paginate manually via the per-API
cursor / page flags the underlying op exposes. Read the next cursor and
offset pagination fields (`page`, `per_page`, `count`, `total_count`, and any
other API-provided fields) from the `result_info` line on stderr. For example,
pass its `cursor` value to `cf zero-trust casb findings list --cursor <value>`.

### Required-field interactive prompting

`lib/dialog.ts` renders interactive input to stderr and normalizes user
cancellation to exit code 130. Callers supply an explicit non-interactive
policy; an interactive default does not silently become a fallback.

Required fields inside an optional request-body object are validated only when a
flag supplies that object. Omitting the object leaves those nested fields
optional. Because yargs performs this validation before the handler, missing
fields in a supplied optional object are rejected rather than prompted for.

For other missing required body fields, cf prompts only humans with terminals
on stdin and stderr outside CI. Detected agents do not get prompts, even with
both terminals attached. Interactive prompts depend on the field type:

- **Plain string fields** → `clack.text` via `promptForRequiredField`.
- **Fields marked `x-sensitive: true` by OpenAPI** →
  `clack.password` (masked input). Forge exposes sensitivity to the generator;
  flag-name heuristics are not used.
- **Enum-typed fields** → `clack.select` via
  `promptForRequiredEnumField`, with the allowed choices as options.

When prompting is disabled, a sensitive field can still read its value from
piped stdin (for example, `echo "hunter2" | cf workers secrets update X`).
Non-sensitive fields do not consume stdin implicitly. If no usable value is
available, cf reports `--<flag> is required`, listing the choices for enums.

Fields required only by a selected nested union branch fail body validation
when missing, including on a TTY; they do not trigger interactive prompts.

Generated dry runs resolve required inputs through the same prompts and
sensitive-field stdin ingestion as execution, and reject missing required
body input. Explicit flags or `--body` take precedence over implicit stdin.
Previews show the request the command would send, redact sensitive
values, and return before authentication or API
requests. Normal executions authenticate and resolve their account/zone
before prompting for required fields or consuming their stdin values.

This is the primary closure of wrangler's "interactive wizard" gap
for the common case (single missing required field). Multi-step
branching wizards (`pipelines setup`, `ai-search create`) require a bounded
hand-written design or remain deliberately unsupported.

## UX Conventions

These have stabilised this repo's voice; preserve them.

- **Banner:** `renderPromptIntro(version)` supplies the compact branded headline. `openSession` prints it once to stderr for an interactive command, including `--version`; bare cf uses the compact presentation directly. `--version` also prints the plain version to stdout.
- **Terminal styling:** Use the semantic helpers in `lib/ui/theme.ts`
  (`theme.brand`, `theme.info`, `theme.muted`, etc.) rather than importing
  Chalk directly, calling explicit color methods, or hard-coding RGB/ANSI
  values at call sites. If a new semantic purpose does not fit an existing
  helper, add a role to the shared palette with light- and dark-background
  contrast coverage.
- **Account announcement:** `Using account: X (source)` only when `DEBUG` is any non-empty value. Avoids cluttering successful runs.
- **Spinner:** Claude Code-style braille frames + elapsed timer; generated API
  requests (GET + mutating) are wrapped in `withProgress`. Labels are
  verb-only ("Creating", "Deleting", "Loading") — the command already
  names the resource. It animates on stderr only in interactive human sessions
  with color support and without `CF_QUIET=1`. The `--quiet` flag is not consulted.
- **Error block:** APIError → `APIError` title; bold `[code]` in error color; bold message; dim `HTTP <status> <reason>` tail. `errorBlock` renders a clack-style left gutter and wraps plain text before applying color.
- **Generated delete confirmation:** clack.confirm; only `--force` bypasses.
  Detected agents and non-interactive sessions refuse without prompting and
  include the `--force` hint in the JSON error record on stderr. The human
  prompt defaults to no, and a declined prompt closes with `└ Aborted.`
- **Secret prompt:** clack.password (masks input).
- **Success line:** `✓ <successLabel>` on stderr, hidden by `--quiet`;
  null/undefined API results suppress stdout output entirely.
- **Messages:** stdout carries only command output; everything else goes
  to stderr, including prompts, spinners and the init, build and deploy
  flows. Use `lib/ui/log.ts` for notices, warnings and flow lines and
  `printSuccess` for success lines. A next step or fix goes on its own line
  (the commands passed to `log.info` / `log.warn`); other commands in a
  message are styled as code. `--quiet` hides notices and success lines,
  never warnings, fixes or prompts.
- **Splash screen:** bare `cf` prints the headline, a short getting-started list, and the docs link. Yargs owns root, group, and command help rendering.

## Global Flags

Live globals (`packages/cli/src/index.ts:buildCli`):

| Flag                  | Alias | Purpose                                                         |
| --------------------- | ----- | --------------------------------------------------------------- |
| `--help`              | `-h`  | Show help                                                       |
| `--version`           | `-v`  | Show plain version on stdout (branded banner on stderr)         |
| `--quiet`             | `-q`  | Suppress non-essential output                                   |
| `--zone`              | `-z`  | Zone ID or domain (overrides `CLOUDFLARE_ZONE_ID`)              |
| `--profile`           | —     | Use a specific auth profile                                     |
| `--mode`              | `-m`  | Mode used to evaluate `cloudflare.config.ts`                    |
| `--temporary-account` | —     | Use a temporary account when unauthenticated (hidden from help) |
| `--event-code`        | —     | Event code for a new temporary account (hidden from help)       |
| `--local`             | —     | Run against the project's local Miniflare state                 |
| `--persist-to`        | —     | Override state directory (default project `.cloudflare/state`)  |

There is no single global resolution order. Zone uses positional value → `--zone` → `CLOUDFLARE_ZONE_ID`; account uses `--temporary-account` → `CLOUDFLARE_ACCOUNT_ID` → project settings → workers-auth selection retained for the current invocation; compliance region uses its environment variable → project settings; and the token uses `--temporary-account` → `CLOUDFLARE_API_TOKEN` → stored OAuth credentials. `--temporary-account` is rejected when credentials already exist or with `--local`. Help never provisions a temporary account, and `cf auth whoami` rejects both temporary-account flags. `--event-code` requires `--temporary-account`, is sent only when a new account is created, and is never cached or printed. There are no `--account-id`, `--api-token`, or `--compliance-region` flags. Build Output deploys take these from the Build Output instead of project settings: account uses the Build Output's recorded `accountId` → `CLOUDFLARE_ACCOUNT_ID` → workers-auth selection, and compliance region uses the recorded `complianceRegion` → `CLOUDFLARE_COMPLIANCE_REGION` → `public`. Setting either variable to a different value from the one recorded is an error.

`--mode` is supplied through the CLI and is available as `ctx.mode` when function-form configuration exports are evaluated.

Generated commands additionally get (per-command, not global): `--dry-run` on every command (mutating and read — reads omit the body preview), `--body` on almost every body-accepting operation, explicit `--file` on eligible upload shapes, and `--force` / `-f` on destructive operations.

An API field never takes a flag cf owns. Its flag comes from `x-forge-params.<key>.flagName`, then its Fern name, then its wire name, and the wire name never changes. Generation fails, naming the operation, field, and flag, when that flag is reserved (see below) or is one cf adds to the command: `--dry-run`, `--body`, and `--force`/`-f` on every command, and `--file`, `--text`, and the `--script-name` alias where cf adds them. Fix this with a descriptive `flagName` in the upstream OpenAPI schema or Forge annotations. Local patches in `generator/cli-compat.overlay.yaml` are a last resort requiring the strong justification documented in the root `AGENTS.md`; existing patches are not precedent for new ones. Runtime-schema commands (`cf ai run`, `cf registrar registrations create`) move such a field to `--input-<flag>`, or leave it to `--body` when that name is taken too.

Structured API output is JSON; generated `binary`/`text` endpoints write their payload verbatim. There is no global output-format `--format`, `--json`, `--ndjson`, or `--fields` switch. Some generated leaves do expose `format` or `fields` as endpoint-specific API parameters. Callers needing ndjson pipe structured output through `jq -c '.[]'`.

Detected agents, CI, and sessions without a terminal on stdin or stderr get
JSON errors automatically. Interactive human sessions keep pretty errors, even
when stdout is redirected. Successful stdout and exit codes are unchanged. A
failure handled by cf in JSON mode ends with a compact error record on stderr, for
example `{"error":{"kind":"api","message":"Forbidden","status":403,"errors":[{"code":10000,"message":"Forbidden"}],"messages":[]}}`.
The `kind` is `api`, `usage`, `transport`, `cancelled`, `command`, or `exit`.
An `exit` record includes `exitCode` when cf has only a nonzero exit code to
report, for example when it passes through a subprocess exit code. API errors
include `errors` and `messages` arrays (entries contain a numeric `code`, a string
`message`, or both), and include `status` only when the HTTP status is available.
Other kinds have no `status`. A plain-text API error can supply a bounded,
redacted `message`. The record does not include stacks, request URLs, full
response bodies, or arbitrary response headers. HTTP 429 records include the
allowlisted retry and correlation fields described above when available.
Credential recovery advice, when available, is included as `error.hint`.
Human error boxes and separate error hints are not printed in this mode.
Progress, prompts, warnings, and subprocess output can
still precede the record; use its final line rather than treating all of stderr
as JSON.

`cf auth whoami` (also available as the hidden `cf whoami` alias) shows a human
summary when stdin and stdout are terminals, outside CI and detected agent
contexts. Its command-specific `--json` flag forces the full JSON result;
`--no-json` forces the summary. CI, non-interactive runs, agents, and redirected
stdout default to JSON. Both modes write the result to stdout; hints and warnings
go to stderr, and `--quiet` retains the result. JSON preserves the existing fields
and adds `profile: { name, source, overridden }`, where `source` is `--profile`,
`CLOUDFLARE_AUTH_PROFILE`, `directory`, or `default` and `overridden` indicates an
environment API token takes precedence over the profile. Verified credentials get
a bold `Authenticated` heading followed by `<email> via OAuth` or `via API Token`,
with a bold info-colored email and muted method, a fallback
when email is unavailable, or an explanation when authentication fails or cannot be
verified. Only named profiles get an `Active profile: <name> (<activation method>)`
line with a bold name and muted activation method; the default profile is omitted.
The `Accounts` block has aligned name and ID columns without indentation or column
headings, using bold info styling for names, matching scope product headings, and
muted styling for IDs. OAuth scope counts
are grouped like `cf auth scopes`, and a hint points to `--json` for all information.
Product counts compare granted scopes with the default set, counting custom scopes
separately; they do not describe effective per-account permissions. Scope grouping
reuses the cached OAuth catalogue only for human output; lookup failures show a
compact explanation. Stored OAuth scopes and expiry never describe an active
environment API token. Exit-code behavior is unchanged.

`cf auth login` enables OS keyring storage when no saved storage preference or
`CLOUDFLARE_AUTH_USE_KEYRING` override exists. It uses workers-auth's platform
backend to write, read, and delete a random key in an isolated probe entry before
persisting the preference; an installed executable alone is insufficient on
headless systems. Windows uses an already installed keyring binding for automatic
selection; `--use-keyring` retains the shared interactive installation path.
Unavailable backends leave the preference unset so later logins can retry, and
cf records a one-time plaintext fallback warning in `state.json`. The shared
auth layer still owns credential migration and storage. Saved preferences and
explicit flags retain their behavior; `--no-use-keyring` persists an opt-out,
and `CLOUDFLARE_AUTH_USE_KEYRING=true` requires the keyring without fallback.

### Download a deployed Worker

`cf init [directory] --from-worker <worker-name>` downloads a copy of a deployed
Worker without deploying or syncing it. The default directory is the Worker
name; another destination must be new, empty, or contain only `.git`.
The command uses cf credentials and account selection to download the modules,
bindings, and exports of the single version serving production traffic directly
from the Cloudflare API, then writes `cloudflare.config.ts` in the Vite-based cf
scaffold without producing a Wrangler config. It restores local Durable Object
and Workflow exports even without an environment binding, and preserves
configured per-entrypoint cache settings. Durable Object exports use the deployed
storage backend, not legacy migration tags. Script tags are not copied to the project;
deployment reads existing tags from the target Worker. `--no-install` skips
project dependency installation, not the API download. Downloads require an ES
module Worker and do not support split deployments, Python Workers, static assets,
container-backed Durable Objects, or Node.js compatibility v1. They do not
reconstruct the original source repository, copy remote resource data, or
retrieve secret values.

### Reserved names

`flagOwnership` in `packages/cli/src/lib/global-options.ts` is the enforced policy, shared by the generator and the runtime-schema commands. Besides the live globals and their aliases, it reserves:

| Flag               | Alias | Reserved for                                                         |
| ------------------ | ----- | -------------------------------------------------------------------- |
| `--remote`         | —     | Force production routing if local ever becomes the default           |
| `--cwd`            | —     | Run as if from a different working directory                         |
| `--config`         | `-c`  | Explicit Cloudflare config-file path                                 |
| `--experimental-*` | —     | Namespace for opt-in feature gates                                   |
| `--json`           | —     | Output-format toggle (claimed against future default-output changes) |
| `--ndjson`         | —     | Output-format toggle                                                 |
| `--pretty`         | —     | Output-format toggle                                                 |
| any single letter  | —     | Aliases                                                              |

The future names are not registered as options, so cf rejects them as unknown. Add a new cross-cutting flag to `FUTURE_OPTION_NAMES` before shipping it; `pnpm generate` then lists every API field that would take it.

## Forge package and OpenAPI pin

`@cloudflare/forge` — the forge binary for every platform, which runs the
plugin that generates the commands, and `@cloudflare/forge/plugin`, the
library the plugin is written with — is on npm as [`@cloudflare/forge`](https://www.npmjs.com/package/@cloudflare/forge), with
the native binary split into six per-platform `optionalDependencies`
(`@cloudflare/forge-<os>-<cpu>`). `packages/cli/package.json` pins an exact
version. The workers-sdk packages bundled into cf, such as `containers-shared`,
`workers-auth`, `workers-utils`, and `deploy-helpers`, are installed from npm at
exact versions. cf's runtime dependencies `build-output-utils`, `config`,
`runtime-types`, and `miniflare` use caret ranges, so a project that also
installs `@cloudflare/vite-plugin` can share the plugin's copies. Renovate
updates only the lockfile and never changes these ranges, so the minimum
versions stay low. Raise a minimum by hand when cf needs a newer release,
including a new major.
Dependency patches are registered in `pnpm-workspace.yaml` under
`patchedDependencies`; workers-auth is not patched.

The two Forge inputs are updated separately:

- **The forge package version** — Renovate groups `@cloudflare/forge` as `forge`
  and opens a `renovate/forge` PR when a new version lands on npm. Its
  post-upgrade tasks refresh `pnpm-lock.yaml`, run `pnpm generate` against the
  unchanged OpenAPI pin, and write a `patch` changeset with
  `scripts/create-forge-changeset.mjs` when `_generated/` changed. Each command
  must match `allowedCommands` in `.github/renovate-global.json`.
- **`config.openApiVersion`** in `packages/cli/package.json`, read by
  `packages/cli/generate.ts` — a commit of
  [cloudflare/api-schemas](https://github.com/cloudflare/api-schemas), whose
  `openapi.json` is the generator input. The `Update OpenAPI`
  workflow (`.github/workflows/update-openapi.yml`) runs `scripts/update-openapi.ts`
  hourly and on an `api-schemas-updated` `repository_dispatch`. It pins the
  latest `main` commit that changed `openapi.json`, regenerates with the pinned forge
  build, writes a `minor` changeset, and opens or refreshes the
  `automation/update-forge` PR. A revision that leaves the generated output
  unchanged is skipped. The existing branch and concurrency group are
  retained so the renamed workflow continues managing existing update PRs.

Both PRs rewrite `_generated/`; whichever merges second is rebased or
refreshed onto the new base and regenerated by its own automation.

To move either pin by hand, edit the Forge version or OpenAPI SHA, then run `pnpm install` and
`pnpm generate`, and commit `pnpm-lock.yaml` and the regenerated output with it.

Build Output uploads retain local Container image tags after success so the
same output remains reusable with `--prebuilt`. The shared image-push helpers
preserve source tags; the Build Output producer owns cleanup when replacing
output or discarding a failed build. Cleanup of temporary images outside that
lifecycle remains in the shared Container helpers.

## Common Forge-side Annotations cf Reads

These live on forge methods (`methodBase` in
`packages/forge/schema/schema.ts`) and are interpreted by cf's generator.
Knowing the set helps when adding new behavior — prefer extending forge
over adding switches in cf src/.

| Annotation                                                                         | Status | Effect                                                                                                       |
| ---------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------ |
| `status: 'deprecated'`                                                             | live   | Skip unless explicitly targeting the CLI; warn on invocation when included                                   |
| body schema `maxItems: N`                                                          | live   | Reject JSON array bodies larger than N, including during dry runs (see `opInfo.maxItems`)                    |
| `x-forge-require-confirmation: 'This …'`                                           | live   | Require confirmation with the supplied message and expose `--force`; pick action labels from the HTTP method |
| response MIME `application/octet-stream`                                           | live   | Bypass the client envelope; write response body verbatim to stdout (derived from response content type)      |
| known text response MIME types (`text/plain`, `text/csv`, `text/html`, `text/vtt`) | live   | Same, but UTF-8 decode the body                                                                              |
| `paramOverride.hidden`                                                             | live   | Param accepted but not surfaced in `--help`                                                                  |
| `paramOverride.required`                                                           | live   | Promote optional OpenAPI param to required CLI flag                                                          |
| `paramOverride.positional: true`                                                   | live   | Promote top-level body field to positional (NOT for path params)                                             |
| `paramOverride.default`                                                            | live   | Informational default for optional API inputs; keeps existing path flags in place without filling them in    |
| `paramOverride.description`                                                        | live   | Override OpenAPI prose                                                                                       |
| `x-fern-sdk-method-name`                                                           | live   | Resolved leaf command name                                                                                   |
| `x-fern-sdk-group-name`                                                            | live   | Dot-separated command/group placement                                                                        |
| `x-fern-parameter-name` (path/query/header parameter)                              | live   | Rename the parameter's flag or positional; the wire name and zone/worker handling are unchanged              |
| `x-fern-property-name` (request-body property, any depth)                          | live   | Rename that segment of the body flag (e.g. `--mtls-certificate-id`); the JSON path is unchanged              |
| `x-forge-aliases`                                                                  | live   | Re-emit a method under multiple `(group, name)` pairs                                                        |
| `x-fern-ignore`                                                                    | live   | Drop the operation entirely                                                                                  |
| `x-forge-hidden`                                                                   | live   | Hide the top-level root when every included operation is marked; selected descendant help remains visible    |
| `x-forge-internal`                                                                 | live   | Explicitly retain a selected internal operation                                                              |
| `x-forge-epilogue`                                                                 | live   | Help-screen epilogue                                                                                         |
| `x-forge-args` / `x-forge-params`                                                  | live   | Full argument/parameter overrides                                                                            |
| `x-forge-params.<key>.flagName`                                                    | live   | Rename a path, query, header, body (dotted path), or form-data field's flag; wins over Fern names            |
| `x-sensitive: true`                                                                | live   | Mark a request field for masked prompting and secret-only stdin ingestion                                    |

Names discussed in planning documents such as `paramOverride.derive`, `x-forge-job-poll`, `x-forge-pre-delete-checks`, `x-forge-confirm-typed-name`, `x-forge-success-message`, and `x-forge-list-pagination` are proposals only. They are not part of the current Forge schema and the generator does not read them.

## Commands

```bash
pnpm install           # forge comes from its pinned npm release
pnpm build             # pinned public OpenAPI → CLI and dist/
pnpm dev               # tsx packages/cli/src/dev.ts
pnpm check             # generation + dependency builds + workspace type checks + lint/format
pnpm check:lint        # Vite+ lint --type-aware
pnpm check:type        # workspace type checks, after generation and dependency builds
pnpm check:format      # Vite+ format check
pnpm fix               # Vite+ lint fix + format
```

Build, type-check, and test commands declare their prerequisites in each
package's `vite.config.ts`, so package-scoped commands also prepare what they
need. Use the shared `task:build` and `task:check:type` names for new workspace
tasks so recursive root commands discover them, with pnpm scripts wrapping
those tasks. Reference configured tasks directly in `dependsOn` (for example
`cf#task:generate`) to share one task within the graph. Use dependency selectors
for `task:build`, as in the container fixture's type-check. Pass focused test
paths directly to `pnpm test`.

## Publishing

Per-PR and per-`main`-commit prereleases via `.github/workflows/prerelease.yml` → [pkg-pr-new](https://pkg.pr.new). Install a published PR or commit with:

```bash
pnpm i https://pkg.pr.new/cloudflare/cf/cf@<sha>
# or
pnpm i https://pkg.pr.new/cloudflare/cf/cf@<branch-name>
```

The previous `publish-{alpha,,cf}.sh` scripts have been removed. Per-commit
prereleases flow through pkg-pr-new. Versioned prereleases and stable releases use
Changesets: `.github/workflows/changesets.yml` opens/updates the Version
Packages PR when changesets exist and publishes to npm after that PR is merged.
Publishing uses npm trusted publishing (OIDC), not a long-lived `NPM_TOKEN`.

Use `pnpm changeset:version` to prepare releases. Before Changesets runs, it
resets cf's prerelease counter when the channel changes: `1.0.0-beta.32`
becomes `1.0.0-rc.0`. Later RC releases increment the counter normally.

Vite+ Pack emits a minified bundle without source maps by default.
`PACKAGE_PRERELEASE_LABEL` may be supplied to the pack `define` configuration,
but no current source module reads it, so the binary does not self-report the
branch or ref name.
