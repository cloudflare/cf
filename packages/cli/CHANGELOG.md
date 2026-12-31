# cf

## 1.5.0

### Minor Changes

- 5bbb697: Push and run Container images in the registry of their jurisdiction

  Images of experimental Durable Object-managed Containers (`schedulingPolicy: "durable-object"`) can now set `jurisdictions` to one or more of `"eu"`, `"fedramp"`, `"retail"`, and `"us"`. `cf deploy` and `cf workers versions create` push them to, and prepare them in, each jurisdiction's managed registry. An image in several registries runs from a reference without a registry host, which each Container pulls from the registry of its own jurisdiction.

  Images built from a Dockerfile for other Containers are now pushed to the managed registry for the Container's `constraints.jurisdiction`, also by `cf previews deploy`.

- 53bd82f: Suggest close commands when a command is not found

  An unknown command now lists up to two close commands, such as `cf zones list` for `cf zone list`. Suggestions cover typos, singular and plural words, swapped word order, and a group left out, as in `cf observability tail` for `cf tail`.

  When no command is close, or the suggestion is wrong, the error points to `cf cli search` with your words in place of the help line.

- 07514de: Update the generated command surface for Cloudflare API schemas revision
  `d24fd0cc8112a8f98ce89cf5c320db39927f57da`.

  - Add `--startup-options` to `cf hyperdrive edit` and `cf hyperdrive replace` to set session variables for origin database connections.
  - Add `--aws-role-role-arn` and `--aws-role-sts-region` to `cf ai-gateway gateways providers update`.
  - Document that `--secret` on `cf ai-gateway gateways providers create` and `update` does not store the key. Create or update the secret in Secrets Store first; the request checks the key against it.
  - Redact `cookies` in `cf request-tracers traces create --dry-run` output.

### Patch Changes

- c78692c: Make boolean header parameters boolean flags

  Header parameters that the API schema declares as boolean, such as `--x-magic-new-hc-target` on `cf magic-transit` tunnel, interconnect and site commands, were generated as string flags. Passing the flag without a value sent an empty header. These flags are now boolean, so `--x-magic-new-hc-target` sends `true` and `--no-x-magic-new-hc-target` sends `false`; an explicit `true` or `false` value still works.

- 8115beb: Register shell completions for the `cloudflare` executable

  `cf complete <shell>` printed a script that registered, and called back, only `cf`, so `cloudflare` (the name to use when another `cf` is on `PATH`) had no completion. The script now registers and calls back the name it was run as, and `--install` names the installed file after that executable: `cf complete <shell> --install` still writes `cf.<ext>`, while `cloudflare complete <shell> --install` writes `cloudflare.<ext>` (and links `cloudflare.fish` in Fish). Each name is installed separately and never touches the other program. The `cloudflare` bin is now its own small entry file that loads `cf`, so the name is known behind package-manager shims, and the Bash scripts for both names can be sourced in the same shell.

- 07d9c4d: Ignore Vitest's `.vitest/` directory in new projects

  `cf init` now adds `.vitest/` to the generated `.gitignore`, so reports and attachments written by Vitest 5 reporters no longer show up as untracked files.

- f608e79: Redact more credentials in generated `--dry-run` previews

  Generated commands now redact every API field marked sensitive in the request preview, including fields nested inside objects and arrays that previously printed in clear text, such as Hyperdrive `origin.access_client_secret`, custom hostname `ssl.custom_cert_bundle[].custom_key` and Realtime recording storage credentials.

## 1.4.0

### Minor Changes

- 3082341: Skip setup's questions with `cf migrate --force`

  `cf migrate --force` now skips setup's questions and uses the detected settings, as `--force` skips confirmation in other cf commands. Without a terminal, setup already goes ahead without asking.

- 2e56008: Update the generated command surface for Cloudflare API schemas revision
  `194ec6f335455631b89ae8d33a1ceb991831076b`.
- 98a9ce3: Update the generated command surface for Cloudflare API schemas revision
  `241f92d3ed9cfab80bed436be22a18e8d86aadec`.
- ab2e041: Update the generated command surface for Cloudflare API schemas revision
  `2a4b5bfc26573c7951063cb8da89dc706d8ca395`.

### Patch Changes

- a221629: Make `--dry-run` show the request a generated command actually sends

  A generated command's `--dry-run` output now matches the request the command sends without it. For example, `cf kv keys put --body hello --dry-run` now shows `hello` in the `value` field the command sends it in, not in a `body` field. Fields the command always adds are included, query values are shown as sent, and `CLOUDFLARE_API_BASE_URL` and `CLOUDFLARE_ZONE_ID` apply as they do for the real command.

  A dry run also fails where the real command would, such as when an upload file can't be read or no zone is given. An uploaded file shows as its path and size, such as `"<pics/photo.png (48213 bytes)>"`, so it can't be mistaken for text sent as written.

- 3082341: Migrate a Wrangler config during project setup

  `cf migrate` now migrates a Wrangler config as part of project setup, and no longer stops when the Git worktree has uncommitted changes. A framework's entry point replaces a Wrangler `main` that points at build output cf no longer produces, such as Nitro's `.output/server/index.mjs`.

- 2cb916f: Suggest `cf auth create <profile>` when a named profile's OAuth token can't be refreshed

  The error previously told every user to run `cf auth login`, which only re-authenticates the `default` profile. With a named profile active, it now names the command that re-authenticates that profile.

- e87903d: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.22.0` → `0.23.0`
  - `@cloudflare/deploy-helpers`: `0.38.0` → `0.38.1`

- 4a91142: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/deploy-helpers`: `0.37.1` → `0.38.0`

## 1.3.0

### Minor Changes

- 8d41f08: Support client-rendered Angular CLI applications in `cf dev` and `cf build`

  Run `cf dev` in a new Angular CLI application to start `ng serve` without
  changing `angular.json`. `cf build` runs `ng build` and packages the browser
  assets with single-page application routing. Use Wrangler for server-rendered
  Angular applications.

- eb8a22c: Keep deprecated commands that explicitly target the CLI.

  Old command names can continue to work after a rename. Deprecated aliases are omitted from `cf cli search`, but running one prints a warning to stderr without changing the command's output.

- 8764313: Load CLI option values from files using `:file`.

  For example, use `--body:file request.json` in place of an inline JSON body.
  Options that already take paths keep their existing syntax, and a leading `@`
  in a literal value is unchanged.

- 59e592c: Stop sending default values for omitted API inputs

  Generated commands show optional defaults in help but leave omitted inputs out of requests, including Stream direct uploads with no expiry.

  **Breaking change:** Required inputs must now be supplied even when the schema or Forge declares a default. To preserve the behavior of scripts that relied on the old defaults, pass these arguments explicitly:

  | Command                                        | Argument to pass                                                                 |
  | ---------------------------------------------- | -------------------------------------------------------------------------------- |
  | Affected `cf ai-search` commands               | `--namespace default` (use `--source-namespace default` for `cf ai-search move`) |
  | `cf alerting policies create`                  | `--enabled true`                                                                 |
  | `cf diagnostics endpoint-healthchecks create`  | `--check-type icmp`                                                              |
  | `cf dns zone-transfers incoming create`        | `--auto-refresh-seconds 86400`                                                   |
  | `cf magic-network-monitoring configs create`   | `--default-sampling 1`                                                           |
  | `cf r2 temporary-credentials create`           | `--ttl-seconds 900`                                                              |
  | `cf realtime kit meetings participants create` | `--preset-name group_call_host`                                                  |
  | `cf ssl keyless-certificates create`           | `--port 24008`                                                                   |
  | `cf waiting-rooms page preview`                | `--custom-html ""`                                                               |

  If a script relies on `cf` sending an optional default rather than letting the API choose, pass that value explicitly too.

- 39ea494: Update the generated command surface for Cloudflare API schemas revision
  `9ae39072b25456c9daa9def2396a57d3cfab8b20`.

### Patch Changes

- 3afb176: Use the supported Worker lookup in `cf init --from-worker`

  Verify that the lookup returns the requested Worker name before downloading, so a name that resembles a Worker ID cannot select a different Worker. List custom domains without the legacy environment filter.

- c2be964: Explain how to recover from resource name conflicts during deploy

  When provisioning hits a name conflict, the error shows the command to inspect the resource and which config field to set before retrying. It includes the existing resource ID when available.

## 1.2.0

### Minor Changes

- 404ce8d: Mark deprecated API parameters in command help

  Show `[deprecated]` beside query parameters, headers, and JSON request-body inputs
  marked as deprecated in OpenAPI, including positional inputs.
  Keep these inputs usable and expose their deprecation status in generated
  command metadata.

- 8c17693: Export a Durable Object's database at a bookmark or timestamp

  Use `--bookmark` or `--timestamp` with `cf durable-objects export` to download an earlier version of the database. Pass a timestamp in Unix seconds or RFC 3339 format. The output includes the bookmark of the exported state, or `null` if the archive has no bookmark.

  ```sh
  cf durable-objects export --worker my-worker --class ChatRoom --name lobby --timestamp 2026-12-07T08:00:00Z
  ```

- 9859cf7: Use the Workers lint preset in new `cf init` projects

  The generated `check` script now catches mistakes such as an unhandled promise before a Worker returns a response. `cf init` shows how to run it with your package manager before deploying. The starter also updates Vite+ from 1.4.0 to 1.10.0 and Vitest from 5.0.5 to 5.1.2. Existing projects are unchanged.

- 182438e: Download a deployed Worker with `cf init --from-worker`

  Run `cf init --from-worker my-worker` to download the Worker into a new local project, or pass a different empty destination with `cf init ./local-project --from-worker my-worker`. The command fetches the Worker directly from the Cloudflare API and writes `cloudflare.config.ts` without running Wrangler or changing the remote Worker.

  Downloads require a single active ES module version and do not support Python Workers, static assets, container-backed Durable Objects, or Node.js compatibility v1. Secret values are not downloaded.

- dcc2997: Enable observability for new Workers created by `cf init`

  The starter Worker now enables logs, Issues and traces with a 5% trace sampling rate. You can adjust these settings in `cloudflare.config.ts` before deploying. Existing projects are unchanged.

- 0a49686: Emit JSON errors automatically for agents and non-interactive sessions

  Emit a structured failure record on stderr without changing successful stdout or exit codes. API failures include the HTTP status, API error codes, and supplementary messages when available.

  Detected agents do not get prompted for missing required flags, generated delete confirmations, or approval to replace an active traffic split during deploy, even when running in a terminal.

  When parsing a failure, read only the last non-empty line of stderr as JSON. Earlier lines can contain plain-text warnings, progress, or subprocess output.

- 2ab3444: Update the generated command surface for Cloudflare API schemas revision `36ae16dc7425133a65d41b798858ccdee7e5426f`

  This revision removes `cf mesh nodes configurations update`. Use `cf mesh nodes configurations replace` instead; it calls the same API endpoint and also accepts `--nat-mode`.

  `cf tunnels list` now lists only Cloudflare Tunnels and no longer accepts `--tun-types`. Switch existing scripts to `cf tunnels list-all` to preserve the previous account-wide listing or to keep using `--tun-types`.

- 1608df6: Update generated commands to Cloudflare API schemas revision
  `53f3f8467d4b2ee87fd90479a478735f4d287459`.

  - Create AI Gateway provider configurations with individual flags or optional raw JSON via `--body`. Use `--secret` to store a new API key. For AWS Bedrock, use `--provider-slug aws-bedrock` with `--aws-role-role-arn` and `--aws-role-sts-region`.
  - **Breaking:** Replace `cf zero-trust access infrastructure ssh-ca list` with `cf zero-trust access infrastructure ssh-ca get`. Update scripts to expect one CA object instead of a list and handle a 404 when no CA exists. Use `ssh-ca delete` without a certificate ID to delete the account's CA.
  - **Breaking:** Remove `--ai-bots-migration-opt-out` from scripts that call `cf bot-management update`; the API no longer accepts this setting.

- db6589c: Add `--config` and `--output` options to `cf workers types`

  Allow pointing `cf workers types` at an explicit Cloudflare configuration file with `--config` (`-c`) and writing the generated declaration file to a custom path with `--output` (`-o`). When omitted, `cf workers types` continues to discover the nearest `cloudflare.config.ts` and write `.cloudflare/types/index.d.ts` next to it.

  ```sh
  cf workers types --config path/to/cloudflare.config.ts --output dist/env.d.ts
  ```

### Patch Changes

- 0266f15: Retry Cloudflare API rate limits for safe reads only

  Remote API commands retry rate-limited reads at most twice, with a ten-second total backoff budget. Longer server delays return the 429 without retrying early, and mutations are never replayed. Set `CLOUDFLARE_API_RETRY=0` when a wrapper manages its own retry budget.

- 62328ad: Keep a nested entry module's path when deploying or uploading a version

  `cf deploy` and `cf workers versions create` uploaded a Build Output entry module at `server/index.js` as `index.js`, so its relative imports resolved from the wrong directory. The entry module now keeps its path from the Build Output manifest.

- 2165b65: Require explicit boolean literals in request bodies

  When an API requires a specific boolean, require the caller to supply it explicitly through a flag or `--body` rather than filling it in automatically.

- 71986c9: Use API form field names in multipart `--dry-run` previews

  `--dry-run` for commands that send form data, such as `cf images create` and `cf pages deployments create`, now shows values from flags like `--require-signed-urls` and `--commit-message` under the field names the API receives (`requireSignedURLs`, `commit_message`). The requests themselves are unchanged.

- 6672420: Stop advertising `--profile` in help for auth commands that reject it

  `cf auth login`, `logout`, `list`, `create`, `delete`, `activate` and `deactivate` listed the global `--profile` flag in their `--help` output even though each command fails with a usage error when it is passed. Their help no longer shows the flag; passing it still fails with the same error. `cf auth whoami`, `cf auth scopes` and API commands still accept and list `--profile`.

- 327ae8b: Find a Wrangler delegate hoisted to the workspace root

  `cf build`, `cf dev` and `cf deploy` looked for Wrangler only in the project's own `node_modules`, so a Worker in a workspace that hoists dependencies (npm's default layout, or pnpm's hoisted linker) failed with "wrangler is declared … but is not installed" even though Wrangler was installed at the workspace root. cf now searches the project's `node_modules` and each parent's up to the detected workspace root, preferring the nearest copy, as it already does for Vite. Installations in a parent directory outside the workspace are still ignored.

- bd58a68: Generate flags for compatible `anyOf` request bodies

  Use field flags for supported object alternatives instead of writing a full JSON body. If the flags do not produce an allowed shape, `cf` groups errors by alternative so you can fix one shape at a time. For more than ten alternatives, it shows the ten with the fewest errors and says how many it omitted. `--body` remains available for requests that flags cannot express.

- c3d5559: Print API warnings even when requests succeed

  Surface API response `messages` on stderr without changing the JSON payload
  on stdout. Warnings remain visible with `--quiet`.

- 4931194: Stop suggesting token permission changes when a Worker upload hits the account limit

  When `cf deploy` or `cf previews deploy` fails with Workers error 10037 (HTTP 403),
  cf now shows the original API error without a misleading token permissions hint.
  This applies to both human-readable and JSON errors.

- 7c32b2d: Require JSON bodies for raw object unions

  Reject missing `--body` when every `anyOf` alternative requires fields. Redact schema-annotated secrets from raw JSON in dry-run previews.

- 885d392: Reject Node.js releases older than 22.19.0 at startup

  cf now exits with an error that names the required version, v22.19.0, when it
  runs on an older Node.js release. Previously it only checked for Node.js 22, so
  releases from 22.0.0 to 22.18.x started without any message even though cf's
  dependencies require 22.19.0, and the error for older majors asked for
  "Node.js v22 or newer".

- 62328ad: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.19.1` → `0.21.0`
  - `@cloudflare/cli-shared-helpers`: `0.4.5` → `0.4.7`
  - `@cloudflare/containers-shared`: `0.29.2` → `0.29.4`
  - `@cloudflare/deploy-helpers`: `0.35.1` → `0.36.1`
  - `@cloudflare/workers-auth`: `0.20.0` → `0.20.2`
  - `@cloudflare/workers-utils`: `0.64.0` → `0.66.0`

- 786ed56: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.19.0` → `0.19.1`
  - `@cloudflare/containers-shared`: `0.29.1` → `0.29.2`
  - `@cloudflare/deploy-helpers`: `0.35.0` → `0.35.1`

- 2cdac07: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.21.0` → `0.21.1`
  - `@cloudflare/cli-shared-helpers`: `0.4.7` → `0.4.8`
  - `@cloudflare/containers-shared`: `0.29.4` → `0.30.0`
  - `@cloudflare/deploy-helpers`: `0.36.1` → `0.37.0`
  - `@cloudflare/workers-auth`: `0.20.2` → `0.20.3`
  - `@cloudflare/workers-utils`: `0.66.0` → `0.67.0`

- 1379add: Preserve required empty request objects

  Keep required top-level objects such as `ip: {}` when assembling requests from flags, without retaining empty optional descendants.

- 6e966d5: Report array request-body types in `cf schema`

  Array fields such as `events` in `cf queues subscriptions create` and `edit` now report `type: "array"` and their item type. This changes only schema output, not how flags are parsed or requests are sent.

- 51e4a00: Make CLI prompts handle cancellation consistently and fail with guidance when a non-interactive workflow requires input with no configured fallback. Reject selections with no available choices, and avoid waiting for terminal input when a secret is missing in CI.
- e48ed7f: Preserve query options on file and multipart uploads

  Vectorize insert and upsert honor `--unparsable-behavior` when reading NDJSON
  from `--file`. Workers KV preserves key expiration options when uploading a
  file or sending a multipart value with metadata.

- 885d392: Support Node.js 22.19.0 and later

  cf now supports Node.js 22.19.0 and every later release, matching Wrangler.
  Previously it required at least 22.23.0, 24.22.0, or 26.12.0 and excluded
  newer majors, which ruled out releases that run cf correctly.

  Projects created with `cf init` require Node.js `^22.19.0 || ^24.11.0 || >=26.0.0`.
  This combines cf's minimum of 22.19.0 with Vite+'s minimum of 24.11.0 on the
  Node.js 24 line.

## 1.1.0

### Minor Changes

- 96c1003: Open container shells without SSH keys

  `cf containers ssh` now opens a shell in the container instance without OpenSSH or `authorized_keys`. This works for Durable Object-managed Containers (`schedulingPolicy: "durable-object"`), except those in a jurisdiction or started before the new connection was available. Other Containers still connect with OpenSSH and their authorized keys. Commands after `--` run in the container, and `cf` exits with the command's exit code. A pseudo-terminal is allocated when stdin and stdout are terminals. Use `--tty` or `--no-tty` to change this.

  Commands no longer run through a remote shell. To use shell syntax such as pipes, run `sh -c`:

  ```sh
  cf containers ssh <ID> -- sh -c 'ls / | head'
  ```

  OpenSSH `ProxyCommand` usage still works. A `ProxyCommand` that passes a command after `--` must add `--stdio`. The hidden OpenSSH options and the deprecated `--legacy-openssh` flag connect with OpenSSH and the container's authorized keys.

- 89f2200: Add Durable Object code update flags to `cf deploy`

  `cf deploy` now accepts `--durable-objects-code-update-mode` and `--durable-objects-code-update-max-delay`, matching `cf workers deployments create`. `immediate` resets active Durable Objects and applies the new code right away. `deferred` lets them keep running their current code until they hibernate or the maximum delay passes. When the flags are omitted, the API's default strategy applies.

- 90821d3: Update the generated command surface for Cloudflare API schemas revision
  `1317cc47250ec7a56f86ddc330d103edd09552fa`.
- b4ac18d: Update the generated command surface for Cloudflare API schemas revision
  `7d93790ecf3e346f381dbc758c2fa83a3095ee04`.
- 63ec822: Update the generated command surface for Cloudflare API schemas revision
  `889e7b2d6d68a51acef254106aebd9398d2e6a64`.
- 2ae41b9: Update the generated command surface for Cloudflare API schemas revision
  `90fcae2b5265de441ed46e824b8df9b893696faa`.
- 33951b1: Update the generated command surface for Cloudflare API schemas revision
  `ff8e0cbfccf4b50a8384c29faee78f1b5b583f3d`.

### Patch Changes

- fdb5f54: Report actionable Cloudflare API rate-limit errors

  HTTP 429 errors show a retry hint in the terminal. Redirected stderr receives a compact JSON error record with API diagnostics, server retry timing, and request identifiers when available. Stdout and the failure exit status are unchanged.

- 9033f7b: Hide `--local` and `--persist-to` from `cf dev --help`

  `cf dev` rejects these cf flags, so its help no longer lists them. For
  Wrangler-based projects, pass `--persist-to` to the dev server after `--`,
  for example `cf dev -- --persist-to=./local-state`. With the Cloudflare Vite
  plugin, set up local persistence in `vite.config.ts`.

- a74bae1: Redact secret values in `cf secrets-store secrets create --dry-run`

  Dry runs now hide sensitive fields in each item of an array request body while leaving non-sensitive fields, such as secret names, visible.

- 375b0d4: Reject non-numeric values for number flags

  A number flag given a non-numeric or infinite value, such as `--per-page abc`
  or `--per-page Infinity`, now fails before any request or dry run with an
  error naming the flag. Previously the value was parsed as `NaN` or `Infinity`
  and sent anyway: as `NaN` or `Infinity` in a query string, or as `null` in a
  JSON body. Repeating a number flag is also an error, rather than sending an
  array.

- 685ee3f: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/deploy-helpers`: `0.34.0` → `0.34.1`
  - `@cloudflare/workers-auth`: `0.19.4` → `0.19.5`

- e57ad0c: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.18.0` → `0.19.0`
  - `@cloudflare/cli-shared-helpers`: `0.4.4` → `0.4.5`
  - `@cloudflare/containers-shared`: `0.29.0` → `0.29.1`
  - `@cloudflare/deploy-helpers`: `0.34.1` → `0.35.0`
  - `@cloudflare/workers-auth`: `0.19.5` → `0.20.0`
  - `@cloudflare/workers-utils`: `0.63.0` → `0.64.0`

## 1.0.0

### Major Changes

- 06ec054: Release cf 1.0

  The first stable release uses the stable Workers configuration, Build Output, runtime types, and Miniflare packages. `cf init` creates projects with `@cloudflare/vite-plugin@^2.0.0`. If your cf project uses a Vite plugin beta or release candidate, upgrade it with `npm install --save-dev @cloudflare/vite-plugin@^2.0.0`.

- e966471: Release the cf 1.0 beta

  Begin the public beta series for cf 1.0. Changesets will publish this release
  and subsequent prereleases under the `beta` npm dist-tag.

### Minor Changes

- e966471: Add `cf access curl`

  Make authenticated curl requests to Access applications while preserving curl
  arguments after `--` and cloudflared's optional unauthenticated fallback.
  The fallback accepts cloudflared's `--allow-request` and `-ar` spellings.

- e966471: Add `cf access login`

  Authenticate with an Access application through the managed cloudflared binary.
  FedRAMP projects use the corresponding Access flow automatically.

- e966471: Add `cf access ssh-config`

  Print cloudflared-backed SSH configuration, including short-lived certificate
  configuration when requested.
  The generated configuration invokes `cloudflared access ssh-gen` for
  certificate renewal.

- e966471: Add `cf access ssh-gen`

  Generate a short-lived Access SSH certificate through the managed cloudflared
  binary.
  FedRAMP projects use the corresponding certificate flow automatically.

- e966471: Add `cf access tcp`

  Proxy TCP, SSH, RDP, and SMB connections through Access. Service-token secrets
  are passed to cloudflared through its environment rather than its arguments.

- e966471: Add `cf access token`

  Print the cached JWT for an Access application through the managed cloudflared
  binary.
  The application URL follows cloudflared's positional command contract.

- 4b70646: Generate commands from the Cloudflare API schemas repository

  The generated command surface now comes from `openapi.json` in
  cloudflare/api-schemas, pinned to revision
  `3caa09607da12e7b79d55b704a20e2cf4ad8af53`. `cf stream webhooks update`
  accepts `--notification-url`, and `cf url-scanner scans create` reflects the
  current set of supported scan countries.

- 029b091: Add persisted keyring storage options to `cf auth login`

  Use `--use-keyring` and `--no-use-keyring` to persist the OAuth credential-storage preference. Apply the preference before reading credentials so users can disable an unavailable keyring backend, and expose the option in help, completions, and tools.

- e966471: Add `cf migrate` for Wrangler projects

  Convert a Wrangler JSON, JSONC, or TOML configuration to `cloudflare.config.ts` using `@cloudflare/codemods`. The command supports Vite and Wrangler bundlers, dry runs, clean-worktree protection, and reports any manual follow-up work left by the migration. Pass `--no-install` to skip installing `cf` in the migrated project.

- 7cbe76a: Reject a `CLOUDFLARE_ACCOUNT_ID` that differs from the Build Output's account

  `cf deploy`, `cf workers versions create`, `cf workers triggers deploy`, and `cf previews deploy` now fail before making any API requests, including with `--dry-run`, when `CLOUDFLARE_ACCOUNT_ID` is set to a different account from the `accountId` recorded in the Build Output. Previously the recorded account was used and `CLOUDFLARE_ACCOUNT_ID` was silently ignored, so a deploy could go to a different account from the one the environment named.

  This is a breaking change for projects that set both to different values. The error says where `CLOUDFLARE_ACCOUNT_ID` came from, such as `.env.staging`, and how to resolve it: remove `CLOUDFLARE_ACCOUNT_ID` or set it to the recorded account to deploy there, or change or remove `accountId` and rebuild.

  A `CLOUDFLARE_COMPLIANCE_REGION` that differs from the recorded `complianceRegion` was already rejected. Its error now uses the same `cloudflare.config.ts` names and also says where the value came from. An invalid `CLOUDFLARE_COMPLIANCE_REGION` now gets the same error as other commands, and that error now names the dotenv file the value came from.

- 1d05d66: Stop persisting account selections between invocations

  If the active credentials can access one account, select it automatically. If they can access multiple accounts and neither `cloudflare.config.ts` nor `CLOUDFLARE_ACCOUNT_ID` chooses one, ask again the next time cf starts while reusing the selection within the current invocation.

- e966471: Add `cf init` for creating and setting up projects

  `cf init [directory]` creates a hello-world Worker in a new or empty directory (a `.git` directory is allowed) using the `@cloudflare/vite-plugin` v2 beta, then installs dependencies with the package manager you pick. After installing, it generates `.cloudflare/types/index.d.ts` with the same generator as `cf workers types`; with `--no-install`, `cf dev` or the new project's `typecheck` script (`cf workers types && tsc`) generates them later. An existing project in the directory is set up for Cloudflare instead, unless it already is, and cf offers to migrate its Wrangler config first if it has one. If you leave out the directory, cf asks which one to use, and it shows the target before making changes. When it finishes, cf lists the next steps, starting with `cf dev`.

  ```sh
  cf init my-worker
  ```

- b48ee28: Run project setup when migrating a Wrangler project

  `cf migrate`, and the migration that `cf dev`, `cf build` and `cf deploy` offer, now detect the project, migrate its Worker settings to `cloudflare.config.ts`, run project setup, then migrate its build settings for the bundler that setup chose. `--bundler` applies when setup doesn't require a bundler, and `--no-install` skips setup along with installs.

- ae6785d: Release the first cf 1.0 release candidate.

  Publish 1.0.0-rc.0 and update the installation and publishing guidance
  for the release candidate channel.

- 5f7ebcf: Add `cf update` to update the current cf installation with its package manager.

  Update a project dependency or a global installation, choose a release tag or version, and preview the package manager command with `--dry-run`.

- 57baca7: Require Wrangler 4.161.0 or newer for the `cf-wrangler` delegate

  cf no longer sets the `CLOUDFLARE_CF_AUTH` environment variable for its development servers. Older Wrangler versions read it to choose cf's credentials when they restarted a remote bindings session, for example after you removed the last remote binding during `cf dev`. Wrangler 4.161.0 keeps using cf's credentials without it, so cf now rejects older Wrangler delegates with an upgrade hint.

- e966471: Add local command discovery with `cf cli search`

  Search the complete CLI command catalogue, including hidden commands, and return five ranked JSON matches with short summaries. Show agent-specific discovery guidance before help output when an agent is detected. API command help now points to `cf schema` for the exact request details.

- 749a8b3: Rank the right command first for common `cf cli search` queries

  Generated commands can now carry search keywords, kept next to the search command because their metadata has no sidecar. Keywords cover the phrasings agents use most for Worker secrets (including Wrangler's `secret put` wording), listing Worker scripts, reading Worker settings, listing accounts and D1 databases, creating a D1 database, reading the Zero Trust organization and querying Workers Logs. `cf deploy` and `cf workers versions create` gain a "secrets file" keyword.

- 45e01e0: Rank `cf deploy` first for static site and Pages deploy searches

  `cf cli search` now leaves out commands hidden from help, and hand-written commands can add search keywords or be excluded from results through their metadata. `cf deploy` gains keywords for static sites, Pages projects, and full-stack applications, and its description now says it deploys all three. The advisory `cf pages deploy` command, which only points to `cf deploy`, no longer appears in search results.

- e966471: Nest CLI telemetry settings under cf cli

  Move telemetry settings from `cf telemetry` to `cf cli telemetry`.

- bb6dd45: Add `cf complete <shell> --install`

  Write the shell completion script to cf's config directory so your shell can
  load the file instead of running `cf complete` on every startup, which cost
  roughly 250ms per shell. bash, zsh, and PowerShell get an rc line that skips a
  missing file; fish gets a symlink into its autoloaded completions directory.
  Pressing TAB keeps installed scripts current after cf upgrades.

  ```sh
  cf complete zsh --install
  # then add the printed line to ~/.zshrc, e.g. on Linux
  # (macOS uses ~/Library/Preferences/cloudflare):
  if [ -f ~/.config/cloudflare/completions/cf.zsh ]; then source ~/.config/cloudflare/completions/cf.zsh; fi
  ```

- ef863e6: Summarize authentication for humans and add `cf whoami`

  Start interactive output for verified credentials with a bold `Authenticated` heading, a bold info-colored email and muted `via OAuth` or `via API Token`, and show a separate activation line only for named profiles. Include accessible account names and IDs in aligned columns without headings or indentation, styling account names like scope product headings. Show grouped OAuth scope counts and a hint to use `--json` for all information. CI, non-interactive runs, and agents continue to receive full JSON; use `--json` or `--no-json` to choose explicitly. JSON adds profile selection information while retaining the existing fields.

  Sanitize control and Unicode formatting characters in human-readable account and identity details while preserving the original values in JSON.

  Add `cf whoami` as a hidden alias for `cf auth whoami`. The interactive default output changes in this beta release; scripts can request JSON explicitly.

- 7c1d66e: Use `--worker` consistently across generated `cf workers` commands

  Accept `--worker` for Worker and version operations that previously required
  `--worker-id` or a positional Worker identifier. Keep `--worker-id` and
  `--script-name` as aliases, and retain positional input for `cf workers get`
  and `cf workers delete`.

  Keep the Worker flag alongside the other command options in help.

- b26d943: Update the generated command surface and vendored Forge packages for
  Forge OpenAPI release `4322e43f4f29a33c7cc9be83ead916d6bc17fa73`.
- d354737: Deploy any prebuilt static asset directory directly with `cf deploy [directory]` and the equivalent Preview deployment and version creation commands.

  The directory form creates assets-only Build Output, reuses optional assets-only Worker configuration, and skips project build delegation. Projects containing a configured Worker entrypoint or Container continue to omit the directory and use the delegated build path.

- 660bd2f: Add custom Cloudflare API headers through `CLOUDFLARE_API_HEADERS`

  Set `CLOUDFLARE_API_HEADERS` to a JSON object such as `{"X-Custom-Header":"value"}` to add headers to Cloudflare API requests. Custom headers override existing unprotected request headers, body and transport headers are protected, and header values outside the diagnostic allowlist remain redacted regardless of log sanitization settings.

- e27d3e6: Add D1 Insights index recommendations and settings commands

  Use `cf d1 insights recommendations` to retrieve index recommendations and
  `cf d1 insights settings get` or `cf d1 insights settings update` to view or
  change the account's AI setting. Use `cf d1 list --fields` to select returned
  database fields, including the opt-in `recommendation_count` field.

- 3dc692a: Default OAuth login to OS keyring storage when available

  `cf auth login` now verifies the OS keyring backend and enables encrypted
  credential storage by default when no storage preference or environment override
  is set. Existing plaintext credentials migrate through the shared auth layer.
  When the backend is unavailable, login keeps plaintext storage with a one-time
  warning and retries the keyring on a later login. Saved preferences,
  `--use-keyring` / `--no-use-keyring`, and `CLOUDFLARE_AUTH_USE_KEYRING` retain
  their existing behavior. This changes the default storage behavior during the
  1.0 beta.

- 459fa81: Add `cf deploy --no-provision`

  Disable automatic resource provisioning for a deployment so bindings without
  required resource identifiers fail instead of creating new resources.
  Provisioning remains enabled by default.

- e966471: Add `--worker` to Build Output deploy workflows

  `cf deploy`, `cf previews deploy`, `cf workers versions create`, `cf workers triggers deploy`, and `cf workers check` now accept `--worker <name>` to use a named Worker from the Build Output instead of the default Worker. The name matches the Worker's configured name. An unknown name fails before any API request and lists the available Workers.

- aa0a99c: Detect Google Antigravity as an AI coding agent.

  Recognize commands run by Antigravity agents in both the IDE and the `agy` CLI through the `ANTIGRAVITY_AGENT` and `ANTIGRAVITY_CONVERSATION_ID` environment markers.
  Capture the agent session ID from `ANTIGRAVITY_CONVERSATION_ID`.

- a7fa33c: Detect DeepSeek Harness as an AI coding agent.

  Recognize commands run by DeepSeek Harness through its `DSH_SHELL` environment marker.
  Capture the agent session ID when `DSH_SESSION_ID` is available.

- e966471: Choose the `cf migrate` bundler from the project

  `cf migrate` now uses the Vite bundler only when `@cloudflare/vite-plugin` is declared next to the Wrangler configuration, and uses the Wrangler bundler otherwise. Previously, every project defaulted to Vite, so migrations of non-Vite Workers reported Vite-only follow-ups even though `cf build` would continue to use Wrangler. Pass `--bundler vite` or `--bundler wrangler` to choose explicitly.

- 5108951: Detect GitHub Copilot CLI, Kiro, Junie, Goose, and Cline as AI coding agents.

  Recognize commands run by these agents through the environment markers each one sets for its shell commands, and capture the agent session ID where the harness provides one.

- b0a8d07: Treat any `AI_AGENT` value as an AI coding agent.

  When `AI_AGENT` names an agent that `cf` has no detector for, `cf` now treats the run as agentic and records the agent as `unknown`, along with the name it gives. Claude Code is also recognised from its `AI_AGENT` value, and its version is recorded in telemetry.

- ca6240e: Use named flags to select a Durable Object for export

  This is a breaking change during the 1.0 prerelease: replace positional Worker,
  class, and object names with `--worker`, `--class`, and `--name`. You can still
  use `--namespace-id` instead of `--worker` and `--class`, or `--id` instead of
  `--name`.

  ```sh
  cf durable-objects export --worker chat --class Room --name lobby
  ```

- c72e06f: Add `cf durable-objects export`

  Download a SQLite-backed Durable Object's database as a single SQLite file
  without waking the object. Name the object as your code does, by Worker, class
  and name, or pass `--id` for objects created with `newUniqueId()`.

- a7f874a: Move streaming tail consumers to `experimental.streamingTailConsumers` in `cloudflare.config.ts`

  This is a breaking change to the experimental config API from `@cloudflare/config` 0.32.0. A `tailConsumers` entry with `streaming: true` is now an invalid config, so commands such as `cf workers types` fail until it is updated. Move each entry that set `streaming: true` to `experimental.streamingTailConsumers`, without the `streaming` field:

  ```ts
  export default defineConfig({
  	worker: {
  		tailConsumers: [{ worker: "tail-worker" }],
  		experimental: {
  			streamingTailConsumers: [{ worker: "streaming-tail-worker" }],
  		},
  	},
  });
  ```

  `cf migrate` now converts Wrangler's `streaming_tail_consumers` to `experimental.streamingTailConsumers`.

- 4fc2294: Add `--force` to `cf deploy` for CI conflict overrides

  Use `cf deploy --force` to upload a Worker when its last deployment came from the script API or its remote configuration conflicts with the local Build Output. Deploys remain strict by default. An aborted upload now points to `cf deploy --force` and exits without a success message.

- dda9acf: Generate commands with the new Forge and its WebAssembly plugin

  cf's command generator is now a Forge plugin that the native Forge binary runs.
  The command tree it produces differs from before in a few ways.

  **Breaking:** commands whose names came from camelCase or snake_case spec names
  are now kebab-case, like the rest of cf. For example:

  - `cf accounts billing getCredits` → `cf accounts billing get-credits`
  - `cf addressing regional_hostnames list` → `cf addressing regional-hostnames list`
  - `cf analytics_engine sql query` → `cf analytics-engine sql query`
  - `cf csamScanner get` → `cf csam-scanner get`
  - `cf fieldExtractors get` → `cf field-extractors get`
  - `cf dls regional_services prefix_bindings list` → `cf dls regional-services prefix-bindings list`

  This affects 42 commands across `accounts billing`, `accounts subscriptions`,
  `addressing regional-hostnames`, `analytics-engine`, `billing profiles`,
  `cloudforce-one`, `csam-scanner`, `dls regional-services`, `field-extractors`,
  `managed-defense` and `user memberships`.

  Commands also gain body flags they previously could only receive through
  `--body`, for example `--allow-resource-types` and `--reject-resource-types` on
  `cf browser-run quick-action`, the address and content flags on
  `cf email-sending send`, and `--status` on `cf user memberships update` and
  `cf user invites respond`. A few flags gain enum choices, and
  `cf tunnels create --config-source` no longer defaults to `local`.

- 24e9142: Group OAuth scopes by product

  `cf auth login` now summarizes granted scopes instead of hinting at the full list, and the new `cf auth scopes` command shows them in the product categories of Cloudflare's OAuth scope catalogue, which it caches for a day. Scopes the catalogue does not categorize are listed under Uncategorized. Pass a product name, `--all`, or `--filter <term>` to list the permissions, with non-read access highlighted and non-default scopes marked as custom. `cf auth whoami` is unchanged.

- 0050a39: Write hand-written command messages to stderr

  Breaking change during the beta: `cf auth login`, `cf auth logout`, the auth
  profile commands, `cf cli telemetry enable` / `disable` and `cf migrate` now
  print their notices, warnings and success messages on stderr, so redirected or
  piped stdout holds only command output, as with generated commands. The auth
  and telemetry commands use clack's log lines and the `✓` success line, which,
  as with generated commands, appears only when stderr is a terminal. A command
  to run next is printed on its own line so it copies cleanly. `cf auth login`
  with `CLOUDFLARE_API_TOKEN` set now warns once that the token takes
  precedence, and `cf auth logout` no longer reports removing OAuth tokens that
  it keeps while `CLOUDFLARE_API_TOKEN` is set.

- 1835314: Add `--dry-run` to hand-written commands

  Validate arguments and preview hand-written commands without executing their handlers. Commands with existing dry-run implementations retain their command-specific previews. Require every hand-written command to declare a dry-run strategy and option during generation.

- ce05416: Add JSON map flags for API request fields.

  Supply map fields as inline JSON objects or `@path/to/file.json`, preserving
  empty maps and nested values. Required map fields must also be present when
  using `--body`.

- 2c98450: Add `cf docs search` for live Cloudflare documentation

  Search guides, tutorials, and examples with `cf docs search "schedule a worker"`.
  Return ranked JSON results with titles, descriptions, and documentation URLs
  without requiring a Cloudflare login. Include the command in agent discovery
  and explain how to fetch complete pages as Markdown.
  Record documentation search queries in telemetry with the same length limit
  and opt-out behavior as CLI command search.
  Extend the agent help disclaimer about identifying information to both search
  commands.

- e966471: Allow `cf` commands to use these variables from `.env` files:

  - `CLOUDFLARE_ACCESS_CLIENT_ID`
  - `CLOUDFLARE_ACCESS_CLIENT_SECRET`
  - `CLOUDFLARE_ACCOUNT_ID`
  - `CLOUDFLARE_API_TOKEN`
  - `CLOUDFLARE_COMPLIANCE_REGION`
  - `CLOUDFLARE_ZONE_ID`
  - `WRANGLER_API_ENVIRONMENT` (legacy)

  The allowlist is intentional: other variables, such as
  `CLOUDFLARE_API_BASE_URL`, are not loaded from project files. Files are merged
  from lowest to highest precedence: `.env`, `.env.local`, then, when `--mode` is
  set, `.env.<mode>` and `.env.<mode>.local`. Values already present in the
  process environment override every file.

  File values are applied only while the relevant part of `cf` is running and
  are removed afterward. Mixed commands such as `deploy` run their delegated
  build before loading the values, then make their API calls with the values
  available. When a cloudflared-backed command needs file values, it makes them
  available only while `cf` resolves configuration or makes API calls, then
  restores them before starting cloudflared.

- 4e4cb09: Store `--local` state in the project's `.cloudflare/state` directory

  `--local` commands now use `.cloudflare/state` next to the nearest `cloudflare.config.ts`, the same directory the Cloudflare Vite plugin uses, so commands like `cf kv keys list --local` see the data your Vite dev server created. Outside a project, pass `--persist-to <dir>` to choose where local state is stored.

  `--local` no longer reads the previous global default. To keep using that state, pass `--persist-to` with the `state` directory under cf's config directory (for example `~/.config/cloudflare/state` on Linux or `~/Library/Preferences/cloudflare/state` on macOS).

- 7da026f: Offer to migrate Wrangler projects before running autoconfig

  When `cf dev`, `cf build`, or the build phase of `cf deploy` finds a Wrangler
  JSON, JSONC, or TOML configuration in a project that is not yet configured for
  cf, it now offers to run the existing `cf migrate` flow. Accepting the prompt
  migrates the project and continues the requested command; declining preserves
  the existing autoconfig behavior. Non-interactive runs do not migrate
  automatically.

- 72dc28d: Refine the `cf migrate` options

  `cf migrate` now takes the Wrangler config as `--wrangler-config <file>` instead of a positional argument, and still uses the one in the current directory without it. `--bundler` and `--no-install` are removed: it always installs what the project needs, and uses the bundler that project setup requires, or the detected one.

- 014eadd: Delegate development registry resolution to Miniflare

  During the cf beta, stop overriding registry paths for `cf dev` and `--local`.
  Miniflare v5 owns the default `<Cloudflare config directory>/dev-registry/v5`
  and the `CLOUDFLARE_DEV_REGISTRY_PATH` override. cf no longer interprets
  `CLOUDFLARE_REGISTRY_PATH` or translates registry settings for child processes;
  exported environment variables reach the selected project tooling unchanged.

  Wrangler retains its own default registry for compatibility. Set the same
  `CLOUDFLARE_DEV_REGISTRY_PATH` for cf and compatible Wrangler/Vite processes when
  they need to share development resources.

- 1dc3664: Require the latest minor releases of supported Node.js majors

  Require Node.js 22.23.0, 24.22.0, or 26.12.0 and allow later releases within
  each major. This is a breaking change during the 1.0 beta: earlier minor
  releases and unlisted Node.js majors are no longer supported.

- 6b19d0c: Upload every binary multipart field from a file

  Generated multipart commands now add a flag for each `format: binary`
  form field besides the payload that `--file` fills. For example,
  `cf pages deployments create` accepts `--worker-js`, `--routes-json`,
  `--redirects`, `--worker-bundle`, and
  `--functions-filepath-routing-config-json`, so a Pages Direct Upload can
  include an advanced-mode `_worker.js` with `--worker-js @./_worker.js`.
  These flags accept literal content or `@path/to/file`, matching other body
  flags while preserving uploaded file bytes and filenames. Both forms upload
  as file parts; inline content uses the original form field name as its filename.
  Before this change, `--file` only reached `_headers` and the other files
  could not be sent.

- 572d2c5: Run the project's own Vite or Vite+ commands

  `cf dev`, `cf build` and `cf deploy` now run the project's installed `vite` or `vp` (Vite+) instead of the internal `cf-vite` executable from `@cloudflare/vite-plugin` when autoconfig identifies it as a Vite project. If you were running `cf dev -- --local`, set `remoteBindings: false` in `cloudflare()` to turn off remote bindings.

  Stopping cf now also stops tools that launchers such as `vp` start, and on macOS and Linux a second Ctrl+C force-stops the command.

- 579a3b0: Fail destructive commands when noninteractive confirmation is unavailable

  Breaking change during the beta: destructive commands invoked without a terminal
  or in CI now exit with status 1 when `--force` is omitted, instead of reporting
  success after aborting. The command still prints confirmation guidance and makes
  no mutation request. Interactive declines retain their existing exit behavior.

- c7a0976: Show project-relative paths in source-mapped stack traces of deployed Workers

  Bundlers write source map `sources` relative to the map file, so maps in a Build Output bundle referred to paths like `../../../../../../src/index.ts`, and deployed stack traces showed them verbatim. `cf deploy`, `cf workers versions create`, and `cf previews deploy` now rewrite `sources` relative to the project root before uploading, so stack traces show `src/index.ts`, and files outside the project keep their `../` prefix. Source maps on disk are unchanged.

  Breaking change: Wrangler projects now require Wrangler 4.161.0 or newer, which writes Build Output source maps with `sources` relative to each map, as `cf` now expects. `cf dev`, `cf build`, and the commands that build before uploading reject older versions with an upgrade hint.

- 5c2f6cc: Add observability live tail

  Stream live observability events with `cf observability tail`. Select `--all` for all observability events, `--worker` for a Worker, or `--zone` for zone events. Use `--filters` alone or with `--worker` or `--zone` to apply JSON filters, inline or from `@filters.json`.

- 8253c4f: Remove `@file` loading from CLI argument values

  String inputs now pass leading `@` characters through literally, including
  `--params` on `cf workflows instances create`.
  Pass inline JSON to `--body` and structured JSON flags. Use
  `--body '{"params":{"key":"value"}}'` to send an object to a workflow. On
  commands that accept JSON string bodies, `--body '"@example"'` sends the
  string `@example`.

  Supply inline JSON to Registrar `--contacts` and Observability `--filters`.
  Binary multipart field flags now take plain file paths, as in
  `cf ai to-markdown --files first.html second.pdf`. Use `--file <path>`
  for the primary payload.

- e966471: Add `cf pages deploy` with Pages deployment guidance

  Direct existing legacy Pages projects to `wrangler pages deploy` when a Wrangler
  Pages cache exists. Direct new projects to `cf deploy` for Pages on Workers
  without attempting a deployment.

- f16cc97: Print a parseable version from `cf --version`

  Write the package version to stdout for `--version` and `-v`, so scripts can
  parse it directly. Interactive use keeps the branded banner on stderr.

- e5105e4: Replace the Preview name positional argument with `--preview-name`

  This is a breaking change during the 1.0 beta: use `cf previews deploy --preview-name feature` instead of `cf previews deploy feature`. Omitting the flag still defaults to the current CI or Git branch; when no branch is available, the error now shows the flag syntax.

- 29442c5: Add `--secrets-file` to `cf previews deploy`

  Use `cf previews deploy --secrets-file .env.preview` to upload secrets with a Preview deployment, in the same JSON or `.env` format that `cf deploy --secrets-file` accepts. Previously, Preview secrets could only be set in the Cloudflare dashboard or with Wrangler.

- dcab54d: Move prompts, progress and workflow messages to stderr

  Breaking change during the beta: prompts, confirmations and the progress
  spinner now render on stderr, so they keep working while stdout is redirected,
  as in `cf kv namespaces create > ns.json`, and a confirmation that used to fail
  there now waits for an answer. Some confirmations in `cf deploy` and
  `cf workers triggers deploy` still ask only when stdout is a terminal, and go
  ahead without asking otherwise. Prompts and the spinner need stdin and stderr
  to be terminals outside CI, so the spinner no longer swallows piped input, and
  Ctrl+C or Esc during the spinner now exits with status 130 instead of 0.
  `cf init`, `cf build`, `cf deploy`, `cf workers versions create` and
  `cf workers triggers deploy` print their messages on stderr too, together
  with the output of the build and install commands cf runs, so scripts that
  read those messages from stdout must read stderr instead. `cf previews deploy`
  no longer prints upload messages into its JSON output, and `cf dev` still
  gives the dev server the whole terminal.

  `--quiet` now also hides notices and the `✓` success line, but never warnings,
  the commands that fix them, or prompts. A declined delete ends with
  `└ Aborted.`, `cf init` prints its next steps below the closed flow so each
  copies on its own, the first-run notices use clack info lines, and the
  dev-server errors use the error frame with each install command on its own
  line.

- 07ff747: Add email protection to `cf tunnels quick-start`

  Use `--allowed-mail` to require email authentication for a temporary tunnel.
  The option accepts exact email addresses, comma-separated lists, and wildcard
  domains, and may be repeated. For example:

  ```sh
  cf tunnels quick-start http://localhost:3000 --allowed-mail "alice@example.com,*@example.org"
  ```

  Protected tunnels require `cloudflared` 2026.9.2 or later. cf checks the selected
  binary before launching and reports an upgrade error for older or unrecognised
  versions. Recipient values are excluded from cf debug logs and telemetry.

- c349e5f: Reject unsupported OpenNext builds before project setup

  Breaking change: `cf` now rejects unsupported OpenNext build paths before changing project files. Migrate to vinext to build with `cf`. Deployments using valid prebuilt artifacts still work.

- c69aac2: Remove the `cf init workers` subcommand

  This is a breaking change: `cf init workers` now initializes a directory named `workers` instead of running a separate Workers initializer. The subcommand did the same thing as `cf init`, but it took the name `workers` away from the `[directory]` positional, and each new product subcommand would have taken another. Use `cf init [directory]` instead.

- bbe47a8: Give API fields that collide with cf's own flags distinct names

  Generated commands no longer drop, merge, or shadow API fields whose names match a cf flag. `cf precursor update --detection-mode` sets the previously unreachable `mode`, and `cf o11y telemetry query` and `cf o11y shared-queries create` gain `--preview`.

  One behavior change: on `cf cloudforce-one priority-intelligence profile update`, the organization profile is now `--organization-profile`, and `--profile` selects the auth profile again. An API parameter named `force` can no longer take cf's confirmation `--force`. `cf ai run` and `cf registrar registrations create` accept schema fields named after cf flags as `--input-<name>` (for example `--input-quiet`), and `cf schema` lists the flag behind a path or query parameter when it has one.

- e208861: Rename `cf update` to `cf self-update` and add `cf self-upgrade` as an alias

  The primary command for updating the running `cf` installation is now `cf self-update`. `cf self-upgrade` and `cf update` remain available as hidden aliases (`cf update` prints a short notice pointing to `cf self-update` unless `--quiet` is passed).

- 9f81826: Require approval before `cf deploy` replaces an active Worker traffic split with a 100% rollout. Confirm the replacement in a terminal or pass `--force` to deploy without prompting. Declining keeps the existing split and exits with a nonzero status. Dry runs remain offline and explain what a real deploy would change.
- e966471: Record CLI search queries and pseudonymous agent session keys in usage telemetry,
  with coverage for hand-written Access and Tunnel commands and completion setup.
- 009a15f: Pass the selected auth profile to development servers

  `cf dev --profile <name>` now sets `CLOUDFLARE_AUTH_PROFILE` for child processes, including framework development commands and the `cf-vite` and `cf-wrangler` delegates. This overrides an inherited profile without passing an unsupported command-line argument.

  Experimental cf delegates now require Wrangler 4.159.0 or newer, or Cloudflare Vite plugin v2 starting at 2.0.0-beta.v.13. Older delegates are rejected even when no profile is specified, so they cannot silently use credentials from another profile. Framework development servers need `@cloudflare/workers-auth` 0.17.0 or newer to use the selected credentials.

- c440926: Record the global `cf` version in telemetry when it delegates to a project-pinned `cf`

  When a globally installed `cf` hands a command to the copy a project pins, it
  now passes its own version to that copy, which adds it to telemetry as
  `globalCliVersion`. `cliVersion` remains the version of the `cf` that runs the
  command, and `delegated` still marks delegated runs. Older global installs do
  not pass a version, so the property is omitted for them.

- 882171d: Skip source maps when uploading to a temporary account

  `cf deploy`, `cf workers versions create`, and `cf previews deploy` no longer upload source maps with `--temporary-account`. Source maps can be larger than the code they map, so they push a Worker towards the upload size limit, and their stack traces are rarely needed before the account is claimed. Deploy again after claiming the account to upload them.

- 116bcf4: Support temporary accounts with `--temporary-account`

  Create or reuse a short-lived Cloudflare account without signing in. cf prints
  a claim URL; use `--event-code` to redeem an event code during account creation.

  Help, authentication checks, and dry runs never create accounts. `cf auth logout`
  clears cached temporary accounts.

- e27d3e6: Add multi-feed filters to Cloudforce One Threat Signals

  Repeat `--feed-id` on `cf cloudforce-one threat-signals articles list` or
  `cf cloudforce-one threat-signals search` to match multiple feeds. Use
  `--feed-category-id` on `articles list` to filter by feed category ID.

- e966471: Add `cf tunnels diag`

  Collect logs, metrics, system information, and network diagnostics from a local
  cloudflared instance.
  Target a specific metrics endpoint, container, or Kubernetes pod and omit
  individual diagnostic sections when needed.

- e966471: Add `cf tunnels login`

  Authorize cloudflared in the browser and download the origin certificate
  required for locally managed tunnels. FedRAMP projects use cloudflared's
  FedRAMP login endpoint automatically.

- e966471: Add `cf tunnels ready`

  Check the readiness endpoint of a local cloudflared instance. The `--metrics`
  address is required.

- e966471: Add `cf tunnels tail`

  Stream structured logs from remote cloudflared connectors, with filters for
  connectors, events, levels, and sampling.
  Management tokens can be supplied through `TUNNEL_MANAGEMENT_TOKEN` so they do
  not appear in the long-lived cf process arguments.

- b50a51a: Record sanitised detail about unrecognised commands in usage telemetry

  When `cf` cannot match the arguments to a command, telemetry now records the
  kind of failure, the recognised part of the command path, whether that part is
  a complete command, and up to three unrecognised words. Only the first word can
  be included as written, and only when it is a `cf` command name in a place
  where a command name was expected; later words and anything else, including
  any extra value after a complete command, are replaced by a category such as
  `<hex>`, `<domain>`, or `<path>`. Unrecognised flags, including short flags such
  as `-x`, are counted, never named.

  Failures inside a group or command keep the `command` value they were reported
  under before. Failures at the top level that were previously dropped – a typo
  with a suggestion, several unknown words, or only flags with no command – are
  now reported as unknown commands.

- 22f028d: Update the generated command surface and vendored Forge packages for
  Forge OpenAPI release `0adf409896a721b233f4fb9fe61655d34ebb166c`.
- 5725210: Update the generated command surface and vendored Forge packages for
  Forge OpenAPI release `10cdded1d9e93c9b055e27cac83b397b2bd7f0c6`.
- baab474: Update the generated command surface and vendored Forge packages for
  Forge OpenAPI release `3a9c5f0fb42a5ce4e8c09b78a19f6f003a2ee7c8`.
- 909e52e: Update the generated command surface and vendored Forge packages for
  Forge OpenAPI release `3fad73eb27c381031c09ccdfa28ef9352029cd5a`.
- 82bb260: Update the generated command surface and vendored Forge packages for
  Forge OpenAPI release `42e2429763eedeb45da732e171b45638c331e356`.
- b18d3bc: Update the generated command surface and vendored Forge packages for
  Forge OpenAPI release `452470fdc5b20e63c0703ecd7641013545bb9cdc`.
- 4456851: Update the generated command surface and vendored Forge packages for
  Forge OpenAPI release `501f083b89efb26dccfb49369db0fe5484109b5a`.
- dc4bd05: Update the generated command surface and vendored Forge packages for
  Forge OpenAPI release `6b00f157496cd6a1792a613dc94654c51273aeb9`.
- daa2626: Update the generated command surface and vendored Forge packages for
  Forge OpenAPI release `995446172c0e88607283d1aae00f3c1f41294d4b`.
- 8be54f5: Update the generated command surface and vendored Forge packages for
  Forge OpenAPI release `af1cbe5ccd4d92c232d8cd9c10a42a49e276238c`.
- df8271c: Update the generated command surface for Forge OpenAPI release
  `e9f3700b7760dcc75e0301e262015ccd516d78d3`.
- e116362: Update the generated command surface and vendored Forge packages for
  Forge OpenAPI release `f20240cf7d68bcebb138ab5ed5240ed523cb10ef`.
- e966471: Update the generated command surface and vendored Forge packages for
  Forge OpenAPI release `b7b98182e1e2a02a7e350ec6010a61a7af68cbef`.
- e99cb94: Update the generated command surface for Cloudflare API schemas revision
  `07fcde7a436f7bbdd9acf8f4afd39ff74674c803`.

  Breaking CLI changes: the old command paths are no longer available. Update
  scripts to use the following replacements:

  - `cf queues consumers update` → `cf queues consumers replace`.
  - Under `cf pay-per-crawl zones`, replace `get-can-be-enabled`,
    `query-can-be-enabled`, and `set-can-be-enabled` with `eligibility get`,
    `eligibility bulk-get`, and `eligibility bulk-edit`, respectively.
  - Under `cf pay-per-use zones`, replace `get-configuration` and
    `update-configuration` with `configuration get` and `configuration edit`,
    and replace `get-can-be-enabled` and `set-can-be-enabled` with
    `eligibility get` and `eligibility bulk-edit`, respectively.
  - Under `cf pay-per-use`, replace `operator get-configuration`,
    `operator update-configuration`, and `operator set-configuration` with
    `buyer configuration get`, `buyer configuration edit`, and
    `buyer configuration replace`, respectively.
  - Under `cf pay-per-use`, replace `agreements create` and `agreements list`
    with `deals create` and `deals list`, respectively.

- 4472d3f: Update the generated command surface for Cloudflare API schemas revision
  `0b6f5865a28c7bb408f8468a173cec59c411345a`.
- 70082ac: Update the generated command surface for Forge OpenAPI release
  `0f98950b33b0fe5f18e64574cc186c820796d40e`.
- e27d3e6: Remove `cf zero-trust risk-scoring` commands no longer in the API schema

  Breaking change: under `cf zero-trust risk-scoring`, the `get`, `reset`,
  `behaviours get`, `behaviours update`, and `summary get` commands are no longer
  available. Update scripts that call them before upgrading. Commands under
  `cf zero-trust risk-scoring integrations` remain available.

- 3785264: Update the generated command surface for Forge OpenAPI release
  `12bf77761d2d2b586854255293d125493d685033`.
- 6847d78: Update the generated command surface for Forge OpenAPI release
  `139a85d54f1e66f0448caacc233c4a03e0e0b154`.
- 6fdb573: Update the generated command surface for Forge OpenAPI release
  `15656f084dd7a0ada54f8f659c749a7248254b9f`.
- abdeb11: Update the generated command surface for Forge OpenAPI release
  `177948ebb88abee3f73ef695ae2ddadb1d13079b`.
- f811aa0: Update the generated command surface for Forge OpenAPI release
  `1bba4ee186a20eceada455707ca28902a644c770`.
- 1288332: Update the generated command surface for Forge OpenAPI release
  `1c2a2f19ace2d4c55bfb77ebb17c408a004c40d0`.

  **Breaking:** `cf user load-balancers pools edit pools pool <pool-id>` is now
  `cf user load-balancers pools edit <pool-id>`, and
  `cf user load-balancers pools edit pools pools` is now
  `cf user load-balancers pools bulk-edit`.

- 6cd9fdb: Update the generated command surface for Cloudflare API schemas revision
  `22fce94bb53c351fa398c0e1352409cb4e8b6160`.
- d4c236d: Update the generated command surface for Cloudflare API schemas revision
  `23b96e30941ce8affc503744ca9fc5170ef24ed1`.
- 8752121: Update the generated command surface for Forge OpenAPI release
  `25d3d64b6ab8b024a15ea087f4f64dff266559ff`.
- 3508d43: Update the generated command surface for Forge OpenAPI release
  `295135ad50f7498c831e9229d5a63170cccd92f7`.

  Breaking change: the following commands have been renamed without compatibility
  aliases. Update scripts to use the replacements:

  - `cf email-routing addresses update` → `cf email-routing addresses edit`
  - `cf email-routing settings update` → `cf email-routing settings edit`
  - `cf email-routing settings apply` → `cf email-routing settings replace`
  - `cf cloudforce-one rules email update-pending-approval` → `cf cloudforce-one rules email approvals replace`

- 34c393f: Update the generated command surface for Forge OpenAPI release
  `2b2a4d864560ba802f264202316ec9eaf8595dd6`.
- 5c22d4c: Update the generated command surface for Cloudflare API schemas revision
  `2b5897fc2d555d6d7da7fa6a2d99290840d9fdef`.
- c27b49c: Update the generated command surface for Forge OpenAPI release
  `2cd0db79834aae45e3eb23a499a20e159ae10155`.
- c761c0e: Update the generated command surface for Forge OpenAPI release
  `2d3b9ab6825d7087ebe00a4b03c2ff219f08e4b4`.
- 654e83f: Update the generated command surface for Cloudflare API schemas revision
  `2f687dad103baa5342ddd1532a2463c5f268f37d`.
- 535514a: Update the generated command surface for Forge OpenAPI release
  `305b054ec4ae4f706ed1270d0d18a45a8c41dd5c`.
- 8129166: Update the generated command surface for Forge OpenAPI release `319dc756af2a642b3122b4db7e3b79ac1fbec7d8`

  Keep `cf auth scopes` working with the OAuth scope catalogue's new IAM group.

- a32ef88: Update the generated command surface for Cloudflare API schemas revision
  `33397eca8a26d5546f12f0f79dd24673e8cf2b47`.

  Breaking change: `cf intel attack-surface-report issue-types get` is now
  `cf intel attack-surface-report issue-types list`. The old name is not an
  alias, so update scripts to use `list`.

- 6de4261: Update the generated command surface for Cloudflare API schemas revision
  `3359e90fa19e8e250ab5a402b0f9dbe65bbe82a3`.

  Breaking: Replace `cf organizations members batch create <organization-id>`
  with `cf organizations members bulk-create --organization-id <organization-id>`.
  Update scripts to pass the ID as a required flag instead of a positional
  argument. The old command has no compatibility alias.

  Use `cf o11y destinations get <slug>` to fetch a Workers Observability
  Telemetry Destination by its slug.

- 0af478d: Update the generated command surface for Cloudflare API schemas revision
  `3489bbde4ea9e57456f5c9d93e38d4b6cee34eb7`.
- 56789bc: Update the generated command surface for Cloudflare API schemas revision
  `35fd5e2c98a046bbff7c94be3e6e2bf1abbcd0ff`.
- ccca31a: Update the generated command surface for Cloudflare API schemas revision
  `36553383f72756b785285e07aec55e1a9aa952e9`.

  Breaking change: two Workers Builds commands were renamed without compatibility
  aliases. Update scripts to use the new commands:

  - `cf builds deploy-hooks update` → `cf builds deploy-hooks replace`
  - `cf builds previews update` → `cf builds previews edit`

- 9fddf41: Update the generated command surface for Forge OpenAPI release
  `3680a9d2d4f075407dbcd5723d00325930c3eedd`.
- 1419584: Update the generated command surface for Forge OpenAPI release
  `3c62cf9a295ce5a87736a7bc202e3184d6fd0d29`.

  **Breaking change:** `cf hyperdrive update` is now `cf hyperdrive edit`.
  Update scripts to use `cf hyperdrive edit <hyperdrive-id>` with the same flags.

- 8b6bc5f: Update the generated command surface for Cloudflare API schemas revision
  `449452845eabe32177d267a91d6951a3ec8ccd4e`.

  **Breaking:** Seven `cf r2 buckets` commands have been renamed without aliases.
  Update scripts to use the new names:

  - `cf r2 buckets cors update` → `cf r2 buckets cors replace`
  - `cf r2 buckets domains custom update` → `cf r2 buckets domains custom edit`
  - `cf r2 buckets domains managed update` → `cf r2 buckets domains managed replace`
  - `cf r2 buckets event-notifications update` → `cf r2 buckets event-notifications create`
  - `cf r2 buckets lifecycle update` → `cf r2 buckets lifecycle replace`
  - `cf r2 buckets local-uploads update` → `cf r2 buckets local-uploads replace`
  - `cf r2 buckets locks update` → `cf r2 buckets locks replace`

- 777bb28: Update the generated command surface for Forge OpenAPI release
  `47f30fe3d687230ce60145cea2f8a3e2284a766f`.

  **Breaking:** `cf dns records batch` is now `cf dns records bulk-apply`.
  There is no compatibility alias; update scripts to use the new command name.

  `cf dns records export` now supports filters such as `--name`, `--type`,
  and `--proxied`.

- f23d2e0: Update the generated command surface for Cloudflare API schemas revision
  `499383a59d1a5cd801743d43cfec8f291b8e1375`.

  Breaking changes for scripts:

  - Replace `cf tunnels hostnames create|delete|edit|get|list` with the corresponding `cf mesh nodes hostnames` or `cf zero-trust devices hostnames` subcommand, according to the tunnel type.
  - Replace `cf magic-transit ipsec-tunnels psk-generate` with `cf magic-transit ipsec-tunnels psk generate`, and `psk-set` with `psk bulk-set`.
  - Replace `cf magic-transit routes empty` with `cf magic-transit routes bulk-delete`.
  - Remove `--site-insights-sharing-enabled` from `cf bot-management update` invocations; this flag is no longer available.

- 1dbe7e9: Update the generated command surface for Forge OpenAPI release
  `4a9d37b27a68d4c7bc23d71600b0b29b61f6c0fd`.

  **Breaking:** Several commands are renamed, and some take their identifiers
  as flags instead of positional arguments. There are no compatibility aliases;
  update scripts to use the new names and inputs:

  - `cf vectorize insert`, `upsert`, and `query` are now
    `cf vectorize vectors insert`, `upsert`, and `query`.
  - `cf vectorize get-by-ids`, `delete-by-ids`, and `list-vectors` are now
    `cf vectorize vectors bulk-get`, `bulk-delete`, and `list`. These take the
    index as `--index-name` instead of a positional argument.
  - `cf vectorize metadata-index` is now `cf vectorize metadata-indexes`.
  - `cf dns settings account views` is now `cf dns views`.
  - `cf cloudforce-one requests get-request-list`, `get-request-read`,
    `post-request-create`, and `put-request-update` are now `list`, `get`,
    `create`, and `update`. The renamed `list` command takes the project type
    as `--project-type` instead of a positional argument.
  - `cf addressing address-maps accounts update` is now `create`. The `ips`
    and `zones` subgroups rename `update` to `create`, `update-bulk` to
    `bulk-create`, and `delete-bulk` to `bulk-delete`. The renamed bulk
    commands take the Address Map ID as `--address-map-id` instead of a
    positional argument.
  - `cf cache origin-cloud-regions bulk update` and `bulk delete` are now
    `cf cache origin-cloud-regions bulk-replace` and `bulk-delete`.
  - `cf intel indicator-feeds permissions create` and `delete` are now
    `grant` and `revoke`.
  - `cf resource-sharing recipients update` and
    `cf resource-sharing excluded-recipients update` are now `replace`.
  - `cf waiting-rooms rules get` is now `cf waiting-rooms rules list`, which
    takes the waiting room ID as `--waiting-room-id` instead of a positional
    argument.

  **Breaking:** Some existing commands change their flags:

  - `cf workers deployments create` renames `--code-update-strategy-mode` and
    `--code-update-strategy-max-delay` to `--durable-objects-code-update-mode`
    and `--durable-objects-code-update-max-delay`.
  - `cf turnstile widgets update` no longer accepts `--region`.
  - `cf turnstile widgets create` no longer accepts the list flags `--page`,
    `--per-page`, `--order`, `--direction`, and `--filter`.

  `cf o11y telemetry live-tail` and `cf o11y telemetry heartbeat` are removed;
  use `cf observability tail` to stream live events.

  New commands include `cf ai-gateway model-aliases`, `cf feedback`,
  `cf pay-per-use agreements`, and `cf pay-per-use enabled-publishers list`.
  `cf queues subscriptions list` accepts an optional `--queue-id` filter.

- 02d7fe4: Update the generated command surface for Cloudflare API schemas revision
  `4f22ea7c0d279a3b0e4903c04b851d383fc10771`.

  Breaking change: Rename `cf stream webhooks update` to `cf stream webhooks replace`.
  There is no alias for the old name. Update scripts to use the new command name;
  the flags and API endpoint are unchanged.

- edd1c14: Update the generated command surface for Forge OpenAPI release
  `5162716769ddc087f36d6661a879e2082c88ee44`.

  **Breaking:** Update scripts that use these renamed commands; there are no compatibility aliases:

  - `cf realtime kit apps update`, `cf realtime kit meetings update`, `cf realtime kit meetings participants update`, `cf realtime kit presets update`, and `cf realtime kit webhooks update` now use `edit` instead of `update`.
  - `cf network subnets initial-resolved-ip edit` is now `cf network subnets initial-resolved-ip replace`.
  - `cf dns dnssec list zsks` is now `cf dns dnssec zsks list`.

  `cf realtime kit meetings active kick` and `mute` no longer accept `--custom-participant-ids`. Use `--participant-ids` with participant IDs instead; it is now required when using individual flags.

- f76ebf3: Update the generated command surface for Forge OpenAPI release
  `517dfa10c98d10ea39f6559dd2a10be2aa7108c8`.
- af49ab3: Update the generated command surface for Forge OpenAPI release
  `536d02b4bd5629be5333aea4cf1024680abac1ef`.
- ab9613a: Update the generated command surface for Forge OpenAPI release
  `57b5196b0cb64ae395bebc71f9a933eeda99bf64`.
- 38091b1: Update the generated command surface for Forge OpenAPI release
  `59bd82aa6c349b9097e34621bd15c4ddf46d6dd1`.
- 4a404df: Update the generated command surface for Forge OpenAPI release
  `5a5ffd71ff49586f7852a9b0257e849d7f43f627`.
- c9820aa: Update the generated command surface for Forge OpenAPI release
  `5ac2398724b4f7e888a22136f87e2098e1c36302`.
- addbeb2: Update the generated beta CWS commands for Cloudflare API schemas revision
  `5aec9e4e3a074fa419d2fe1b7c0894e513c29a3e`.

  **Breaking:** `cf zero-trust cws tenant-structures nodes batch <structure-id>`
  is now `cf zero-trust cws tenant-structures nodes bulk-apply --structure-id <structure-id>`.
  There is no compatibility alias; update scripts to use the new command name and flag.

  **Breaking:** `cf zero-trust cws policies delete <policy-id>` no longer removes
  policy-set memberships. Detach the policy from every policy set before deleting it.
  Likewise, detach a policy set from every deployment before running
  `cf zero-trust cws policy-sets delete <policy-set-id>`.

- 03d98f2: Update the generated command surface for Forge OpenAPI release
  `5cd842b29c1b114b8e0b2550e281b049168c70e0`.
- 4f7b6b4: Update the generated command surface for Forge OpenAPI release
  `5de500b2959b09d00972516cac5a6c56aec4878a`.
- b57bd05: Update the generated command surface for Cloudflare API schemas revision
  `648ac278ca890f8f23a37c68b6e02ad1fae3c8bb`.
- 2ab9263: Update the generated command surface for Forge OpenAPI release
  `650bd71c22db3b938a4611bf4cc5afd896b400b7`.
- 7993e1d: Update the generated command surface for Forge OpenAPI release
  `67c5887b849fdde3ac07438146fa92a0010e2f53`.
- a49ccc4: Update the generated command surface for Forge OpenAPI release
  `681d29f5e85e306719df10b35716789877ac7273`.
- eb7222c: Update the generated command surface for Cloudflare API schemas revision
  `6ec8f104045b1c32c5f2e58975fb32f274d403a6`.

  **Breaking changes:** Update scripts that use these `cf cloudforce-one` commands:

  - Replace `update` with `edit` under `priority-intelligence interests`, `threat-intel datasets`, `threat-intel events` (including `categories`, `legacy raw`, and `queries`), `threat-intel indicators` (including `relationships`), `threat-intel tags` (including `categories` and `relationships`), and `threat-signals feeds` and `skills`.
  - Replace `priority-intelligence matches update` with `priority-intelligence matches triage`.
  - Replace `threat-signals articles mark-read` and `bulk-mark-read` with `edit` and `bulk-edit`, respectively.
  - Replace `threat-intel events bulk-update` with `threat-intel events bulk-edit`.
  - Replace `threat-intel events delete <dataset-id>` with `threat-intel events bulk-delete --dataset-id <dataset-id>`.
  - Pass numeric values to `--page` and `--per-page` on `requests messages list`.

  `cf brand-protection urls get` and `cf brand-protection urls submit` have been removed, with no direct CLI replacements.

- 5ef0a6d: Update the generated command surface for Forge OpenAPI release
  `708fba786988846438caab6d7540f4f5006a2a5f`.
- 54749e6: Update the generated command surface for Forge OpenAPI release
  `756f9aff74f1e99065fffe66b66402c07723578d`.
- c7bd143: Update the generated command surface for Cloudflare API schemas revision
  `7887e609c0f2f074898fc23a1f9125e6917a28c0`.
- 29e7883: Update the generated command surface for Forge OpenAPI release
  `7c83928ea79d7acfe846a39b6f395868f8fbbd05`.
- ed6ede0: Update the generated command surface for Forge OpenAPI release
  `80f6db555998a4c823486cd330c4aed0bfc0f758`.
- 31c2752: Update the generated command surface for Forge OpenAPI release
  `8340c3b1a7398334c201a86a5bf679aae28b715e`.
- e290be1: Update the generated command surface for Forge OpenAPI release
  `843eae2fbf4fe774ef9c91021dd34017ac9c970a`.
- 9b339a6: Update the generated command surface for Forge OpenAPI release
  `880ff24a8d487f05651f6dc24f482b9845127c7f`.
- 6812ca9: Update the generated command surface for Cloudflare API schemas revision
  `8a9aa8bc887a74dd000d9d2ea65e6e291096e489`.

  Breaking: use `cf rulesets replace` instead of `cf rulesets update`, and
  `cf rulesets entrypoint replace` instead of `cf rulesets entrypoint update`.
  The old command names are no longer accepted. Update scripts to use the new
  names; the underlying `PUT` endpoints and request bodies are unchanged.

- 8da8d8a: Update the generated command surface for Forge OpenAPI release
  `8b1a451819bc546d410e41cca71a86bcc2779808`.
- 226c5b4: Update the generated command surface for Cloudflare API schemas revision
  `8cca8c91c67d4b9a1488a56665ad1da6f839f2f6`.
- d66c45c: Update the generated command surface for Forge OpenAPI release
  `8d8fce5a1edf15130a46eeaa2b967fab08c049cf`.
- a2cc5dd: Update the generated command surface for Cloudflare API schemas revision
  `904c543412786c28ed09dc263c6668df8901cf18`.
- be5d271: Update the generated command surface for Forge OpenAPI release
  `939a69bb5ebb7cbe7a03260caf326a1838bfb9d6`.
- 23a346e: Update the generated command surface for Forge OpenAPI release
  `93e5a0d5d5550d0b849622f86c949bd3f606241f`.
- e38e90d: Update the generated command surface for Cloudflare API schemas revision
  `94836d3213db40cb445fe3bbd9fad036498eb040`.
- 143eba5: Update the generated command surface for Cloudflare API schemas revision
  `9533eb9d2f102c354b4e4546297678c0c7b807e7`.
- 4bb05f0: Update the generated command surface for Cloudflare API schemas revision
  `997ede33e123e947bb3360019fe15f68ca40575a`.
- c49b21d: Update the generated command surface for Cloudflare API schemas revision
  `9a5e4d44bd74d90fa9e4822142b8eb67e4ba3c70`.
- dbbdcb3: Update the generated command surface for Forge OpenAPI release
  `a3c32024372cc93b9572dd62cacaeb270e7221a4`.
- 4d716b2: Update the generated command surface for Cloudflare API schemas revision
  `abc01d069bea19cb16fafed15f66ffe9a337e617`.
- 52808b7: Update the generated command surface for Cloudflare API schemas revision
  `ac1818b346eda5d52ce15ba63cd940fa820bbda8`.

  **Breaking:** Replace `cf firewall payload-logging update` with
  `cf firewall payload-logging replace` in scripts and automation. The old
  command has no alias. The command flags and API request are unchanged.

- 8e51747: Update the generated command surface for Forge OpenAPI release
  `acc1cbed2ca3136244a31aee12f25fc6164566cc`.
- b20e692: Update the generated command surface for Cloudflare API schemas revision
  `b8648f7b4ac399dfb7a8ec0a55a1e834f56ac5a4`.
- c4f8a9d: Update the generated command surface for Cloudflare API schemas revision
  `c020280b640697061f994f8fe305d7523e0f17b6`.
- a3505e9: Update the generated command surface for Cloudflare API schemas revision
  `c28b5d8f38295e72ea94919e205e01994d0f9750`.
- 2c23273: Update the generated command surface for Cloudflare API schemas revision
  `c2cb5ab00a5c00a374521bfce39b58dd3ee4b516`.
- d11af6b: Update the generated command surface for Forge OpenAPI release
  `c4fbef6545cc3ae3ef7724398dc12e1fecbd9183`.
- f08f693: Update the generated command surface for Forge OpenAPI release
  `cd7e523512a1ee2fb6b5b041daa68661e61c9119`.
- 2c4ec34: Update the generated command surface for Forge OpenAPI release
  `d04a1ddd718bb1c91f79d3220174e5a16ed1cacd`.
- b53a8be: Update the generated command surface for Forge OpenAPI release
  `d35bb4402f3864b83e802be14ca7f58eb920528b`.
- d8f02a9: Update the generated command surface for Forge OpenAPI release
  `d4d9f31102dedfa2249f5a9e8ead7e41f5daa83b`.

  This prerelease includes breaking command renames without aliases. Update scripts
  from `cf workers secrets bulk` to `cf workers secrets bulk-edit` and from
  `cf workers-for-platforms dispatch-namespaces scripts secrets bulk` to
  `cf workers-for-platforms dispatch-namespaces scripts secrets bulk-edit`. The
  `cf email-security` subgroups `allow-policies`, `block-senders`, `content-policies`,
  `domains`, `trusted-domains`, and `url-ignore-patterns` rename `batch` to
  `bulk-apply`.

  Add `--multiprovider-enabled` to `cf ai-gateway gateways create` and `update`.
  Add `--forward-client-ip-headers` to `cf google-tag-gateway config update` and
  make `--hide-original-ip` optional and deprecated; it no longer affects traffic.

- db26dd4: Update the generated command surface for Cloudflare API schemas revision
  `d8e62de06a79e20fce7dca43a4fb801e24e72c74`.
- 4639091: Update the generated command surface for Cloudflare API schemas revision
  `dad3e59883c0527995d3896dae82970383b19e45`.
- 3d77bb8: Update the generated command surface for Cloudflare API schemas revision
  `df4199d61448de7e296a83e9aee473786980f08e`.
- b5c770a: Update the generated command surface for Cloudflare API schemas revision
  `df5b78801a495a6843e4c104737be9b22d6bdc7f`.
- b191479: Update the generated command surface for Forge OpenAPI release
  `dfab495170fee6a8af2746ed4d624db8f9fe688a`.
- 5d73ef2: Update the generated command surface for Forge OpenAPI release
  `e1efbc5cd81998e61b22b2bfbec150054c876e49`.
- 54b5920: Update the generated command surface for Forge OpenAPI release
  `e2386f5f515cf598f7ebdf682f2eeb60f43d9088`.
- 16a20a5: Update the generated command surface for Forge OpenAPI release
  `e2b8c60b0222e9df2db7db83fdbf465f099a5189`.
- 8f8a0ce: Update the generated command surface for Forge OpenAPI release
  `e2d50301c8e4b04ebc02f6632c3a317d4960819d`.
- c1bfbba: Update the generated command surface for Cloudflare API schemas revision
  `e644d40187303e434fdf387df24db64f529db6e3`.
- 1cb1ee1: Update the generated command surface for Cloudflare API schemas revision
  `e670d81563db04251a7f499618c723f196f356cc`.
- a602697: Update the generated command surface for Forge OpenAPI release
  `e91e65be9898b6bc400231f36ce77e8e7d5a02ab`.
- c6fdafc: Update the generated command surface for Forge OpenAPI release
  `ec19e9f82e219137a547ca40f48babe71c69e481`.
- aaa712d: Update the generated command surface for Forge OpenAPI release
  `ec5b5772f5cf7dfb16c49f3527671edfa37bb666`.
- b41c8c2: Update the generated command surface for Forge OpenAPI release
  `ed698981af6372f8885d147b985cbde121ed2fe2`.
- 6fb4c63: Update the generated command surface for Cloudflare API schemas revision
  `edd9781eaacf1f8e98335872fd4a12bd62c20e39`.

  **Breaking:** Replace `cf cloudforce-one priority-intelligence profile update`
  with `cf cloudforce-one priority-intelligence profile replace` in scripts. The
  old name is no longer accepted.

  `cf zero-trust access users revoke --devices` now sends `devices` in the JSON
  request body instead of the query string. When using `--body`, include `devices`
  in the supplied JSON instead of passing it as a separate flag.

- b08875a: Update the generated command surface for Forge OpenAPI release
  `f816e2612cac2b5489403d1011e8ff0d362d8cf0`.
- ab93021: Update the generated command surface for Forge OpenAPI release
  `fd89c869d0cfca05d431fa56fdec63ebe96e7c37`.
- 25ad929: Update the generated command surface for Forge OpenAPI release
  `fdbc7d9b0fdce613501dd81cb37466fbaf0b7cca`.
- 2f2745f: Update the generated command surface for Forge OpenAPI release
  `fdc1aa8a39e2e515f26c2fc6109d7e93050e811c`.
- 7ef1a2e: Validate array body limits instead of batching requests

  Reject JSON array bodies that exceed the API schema's `maxItems`, including inline
  input, files, and dry runs. Remove automatic request batching for every HTTP method
  so array limits cannot silently change an operation's meaning or lose results.

- e966471: Use the Vite plugin v2 beta for delegated Worker development and builds

  Require the Vite plugin v2 beta delegate and recommend installing it through
  the `beta` npm tag. Projects using delegated Vite commands must upgrade because
  Vite plugin v1 is no longer accepted as a local runtime implementation.

- cbe15ec: Initialize Workers with Vite+ checks, formatting, and Workers-runtime tests. Align Vite and Vitest across supported package managers while keeping cf responsible for development, builds, and deployment.

  Use the project-local `vp` executable for Vite+ development and builds. This avoids downloading a separate Vite with npm or failing to find a `vite` executable with pnpm.

- 0848e17: Offer to delete a Worker's Container applications with `cf workers delete`

  The command finds applications owned by the Worker before deleting it. It offers to delete them interactively and warns when it leaves them behind. To opt in without a prompt, run `cf workers delete <worker> --delete-containers --force`. `--force` alone still only skips confirmation. Application deletion is asynchronous, so instances may take a while to shut down.

- 6df29e1: Support the Cloudflare config 1.0 release candidate and Build Output v1

  cf now reads and writes Build Output under `.cloudflare/output/v1/`. The root
  `config.json` keeps account settings under `settings` and records cf as its
  `producer`. Output in the older v0 format is rejected, so rebuild projects
  before deploying them with this release.

  Container `max_instances` defaults to 20 when the config leaves it unset,
  matching Wrangler.

  `cf dev`, `cf build`, `cf deploy` and `cf previews deploy` now require
  `@cloudflare/vite-plugin` 2.0.0-rc.0 or newer, and `cf init` scaffolds new
  projects with `@cloudflare/vite-plugin@^2.0.0-rc.0`.

  Use the published Workers SDK packages, including Wrangler 4.163.0 or newer
  for the Wrangler delegate to produce compatible Build Output.

- 900c9ac: Expose `cf workers secrets update` and `cf workers secrets bulk`.
- aa1d296: Use `worker.name` from `cloudflare.config.ts` when `--worker` is omitted

  The API-backed `cf workers` commands (`secrets`, `versions`, `deployments`, `get` and `delete`) now fall back to the project's `worker.name`, evaluated with the current `--mode`, when `--worker` is not passed. The name's source is printed on stderr unless `--quiet` is set; destructive confirmations still name the resolved Worker. Config load and validation errors are reported when the fallback is needed. Passing `--worker` works as before.

### Patch Changes

- e966471: Improve terminal colour contrast on light and dark backgrounds.

  Route terminal styling through a semantic palette designed to remain legible on both light and dark backgrounds.

- 51b8cef: Format the account-selection config hint consistently

  After you pick an account, the tip for making it the project's default now
  joins the prompt's guide, wraps to the terminal width, and keeps its snippet
  free of guide characters so it copies cleanly. When the project already has a
  `cloudflare.config.ts`, the tip names that file and shows only the `accountId`
  line to add. `--quiet` now omits the tip.

- cde5fa3: Explain how account-or-zone commands pick their scope

  Commands that serve either an account or a zone, such as `cf rulesets list`
  and `cf load-balancers account list`, now say in `--help` that they run
  against your account unless you pass `--zone`, and that they ignore
  `CLOUDFLARE_ZONE_ID`.

- a50dd58: Show additional API error messages on stderr

  Include the response envelope's `messages` entries after `errors` when a request fails, so validation details such as missing parameter names are visible. Preserve the full envelope for `success: false` responses returned with a successful HTTP status, and keep successful-response output unchanged.

- ae3ef2f: Write `application/protobuf` API responses as binary output

  Responses declared as `application/protobuf` (the standard protobuf media type) are now treated as binary, like `application/vnd.google.protobuf`, so `cf workers versions profile` keeps writing raw pprof bytes when the API spec adopts the standard type.

- edc13df: Prepare generated commands to preserve audio API responses

  Recognize `audio/*` responses as binary data in the command generator and its
  operation descriptors, including schemas without `format: binary`. Future commands
  generated for audio endpoints will write the exact bytes to stdout so they can be
  redirected to a file. No commands generated from the currently pinned OpenAPI
  specification declare audio responses, so this change does not alter the behavior
  of any currently shipped command.

- a3eb61e: Accurately report missing auth profiles

  When commands resolve or are given a non-existent auth profile, report that the specified profile
  was not found and list available profiles instead of emitting a misleading "No authentication token found" error.

- 3766ffe: Deploy static sites that autoconfig detects, such as a static Astro site

  `cf build` now writes the files a detected static site builds as assets-only Build Output, so `cf deploy` deploys them as an assets-only Worker instead of failing with "No Build Output found".

- d4c61ea: Load `.env` files for the Build Output's mode when `--mode` is omitted

  `cf deploy`, `cf workers versions create`, `cf workers triggers deploy`, and `cf previews deploy` now load `.env.<mode>` and `.env.<mode>.local` for the mode recorded in the Build Output when `--mode` is not passed. Previously they read only `.env` and `.env.local`, so deploying a staging build without repeating `--mode staging` could use the account and API token from `.env` instead of `.env.staging`.

  Vite records its default `production` mode when a build runs without `--mode`, so these commands now also load `.env.production` for such builds, matching the files the build itself used. An explicit `--mode` must still match the recorded mode.

- 2e6c118: Explain dotenv variable expansion in `--secrets-file` help

  Document how dotenv secrets files passed to `cf deploy` and `cf workers versions create` expand `$VAR` and `${VAR}` using process values and earlier file values. Process values override matching file keys, including explicitly empty values. Only keys declared in the secrets file are uploaded.

  Explain how to escape literal dollar signs with a backslash (`PASSWORD=pa\$word`), or use JSON to preserve values exactly. Only use trusted dotenv secrets files, since references can read and upload any process environment value. JSON secrets files and API bulk-secret commands retain their existing behavior.

- 04aa606: Run detected framework commands using locally installed executables.

  Resolve framework executables from the application and ancestor node_modules directories, including hoisted workspace dependencies. Keep generic delegated commands, package installation behavior, and the dev server's inherited terminal streams unchanged.

- 6521749: Deploy to the Worker named by `CLOUDFLARE_CI_OVERRIDE_WORKER_NAME`

  `cf deploy`, `cf previews deploy`, `cf workers versions create`, and
  `cf workers triggers deploy` now deploy the selected Worker under
  `CLOUDFLARE_CI_OVERRIDE_WORKER_NAME` when it is set, matching Wrangler's
  `WRANGLER_CI_OVERRIDE_NAME`. Workers Builds sets it to the connected Worker, so
  production deployments and Previews stay attached to that Worker even when
  `cloudflare.config.ts` uses a different name. cf warns when the names differ
  and reports the override in the output file. Other Workers and binding targets
  are unchanged.

  `cf deploy` and `cf workers versions create` also accept
  `CLOUDFLARE_CI_MATCH_WORKER_TAG`, the equivalent of `WRANGLER_CI_MATCH_TAG`, and
  fail when the deployed Worker's tag differs.

- a251687: Clarify the banner when using a project's local cf version

  Show `local version` instead of `delegated` when a global cf installation runs
  the version installed in the project. This makes the banner easier to understand
  without knowing how delegation works.

- e966471: Honor DO_NOT_TRACK=1 as an opt-out for cf telemetry.
- 6808c0f: Align command metadata defaults with CLI behavior

  Only advertise defaults that generated commands actually apply, so `cf tools`
  does not imply that omitted PATCH or PUT body flags reset existing settings.
  Preserve discriminator defaults and omit defaults for conflicting, repeated,
  and JSON-valued flags consistently with the command builder.

- 775a37f: Include destructive confirmation flags in command metadata

  Expose `--force` and its `-f` alias in shell completions and other metadata consumers for generated DELETE commands and operations that require confirmation.

- bb6dd45: Print `cf complete <shell>` scripts faster

  The init script does not depend on cf's command catalogue, so skip loading
  it. `eval "$(cf complete zsh)"` in a shell rc now costs roughly a third of
  what it did.

- 947d0c9: Show the shell completions tip at most once, and never in CI

  cf now saves that it has shown the tip before it prints it. If cf cannot write
  its state file, the tip no longer appears on every run. CI runners that attach
  a terminal no longer see the tip.

- 0d7643d: Report an invalid `cloudflare.config.ts` in the same format as the Vite plugin and Wrangler

  Each problem is now shown as a `✖` message followed by its `→ at` path, under an ``Invalid `cloudflare.config.ts`:`` heading, instead of as a `- path: message` list. `@cloudflare/config` now formats these errors itself, so cf, the Vite plugin, the Vitest plugin and Wrangler all show the same message.

- b5c5756: Correct action labels for commands that require confirmation

  Show Updating/Updated for confirmed PUT and PATCH operations and neutral
  Processing/Done labels for confirmed POST actions. Keep their operation-specific
  warnings and `--force` behavior, and reject missing required `--body` input before
  asking for confirmation.

- 631de42: Keep `--body` help explicit about raw JSON input.

  Generated commands that accept JSON now describe what the flag expects, followed by any API-specific request-body guidance.

- a36fa5f: Apply large local D1 migrations as a batch of SQL statements

  Use Wrangler's shared SQL splitter so `cf d1 migrations apply <database-id> --local` can apply migration files larger than SQLite's per-statement SQL length limit when their individual statements fit. Keep each migration and its bookkeeping insert in one atomic batch, preserving rollback on failure.

- b31a9ea: Reject D1 migration names that cannot be stored on Windows

  `cf d1 migrations create` now rejects names containing `:`, `*`, `?`, `"`,
  `<`, `>`, or `|`. On NTFS a `:` wrote the SQL into a hidden alternate data
  stream of an empty file, so the migration was never applied and the next one
  reused its number. The other characters failed with a raw filesystem error.

- aa1dd58: Allow dependency metadata uploads to be disabled with an environment variable

  Set `CLOUDFLARE_DEPENDENCIES_INSTRUMENTATION=false` to omit npm package dependency metadata from Worker deploys and version uploads. The variable can also be set in cf's supported `.env` files.

- 524fd1c: Read every numbered page during deployment resource lookups

  Fix `cf previews deploy` failing to find a Container's Durable Object namespace
  when it appears after the first 1000 namespaces. Deployment helpers now follow
  page-number pagination, including for Queue provisioning lookups.

- a71dd9b: Reject unsupported persistence-directory overrides in `cf dev`

  `cf dev --persist-to <dir>` now reports that the option is unsupported instead of
  silently ignoring it. The validation runs before project setup or dev-server
  startup, while `cf dev --help` remains available with the option present.

- b719948: Remove unused `blake3-wasm` runtime dependency

  `@cloudflare/deploy-helpers` switched to `@cloudflare/workers-utils/asset-hash`
  (inlined `hash-wasm`), so `cf` no longer needs `blake3-wasm` at runtime or in
  its bundle externals.

- 1f0303e: Avoid project setup changes during deploy dry runs

  Pass `--dry-run` to framework setup and Wrangler config conversion for `cf deploy`, `cf workers versions create`, and `cf workers triggers deploy`. If setup is needed, show the planned changes and skip the build and upload.

- 2aea37c: Deploy SSH settings for Durable Object-managed Containers

  `cf deploy` now forwards a Durable Object-managed Container's `ssh` and `authorizedKeys` from Build Output to the Containers API.

- c5d68e2: Accept the `us` jurisdiction in `cf durable-objects export`

  `--jurisdiction` now takes `us`, a documented Durable Objects jurisdiction, alongside `eu`, `fedramp` and `none`.

- cde5fa3: Reject `--zone` without a value

  An empty `--zone` used to fall back to `CLOUDFLARE_ZONE_ID`, and `--dry-run`
  previewed a `/zones//` path. On commands that serve both an account and a
  zone, it also switched to zone scope. cf now stops with
  `--zone requires a non-empty value.` and, as with `--mode`, rejects a repeated
  `--zone`.

  Commands that forward arguments, such as `cf containers ssh`, used to drop a
  `-z` with no value, so `cf containers ssh <id> ls -z` ran plain `ls`. That now
  stops with the same error. Put forwarded arguments after `--`, as in
  `cf containers ssh <id> -- ls -z`.

- fc04a74: Resolve zone names beyond the first page of an account

  Filter zone lookups by domain name so `--zone` and `CLOUDFLARE_ZONE_ID` can
  resolve zones in accounts with more than one page of zones. Cache each name
  separately within its account.

- 990a9c4: Include the raw-response `--text` flag in command metadata

  Expose the existing optional flag in shell completions and `cf tools` schemas for commands with binary responses. Keep its type, description, and default aligned with the generated command builder.

- 30de18f: Fix generated flags for composed scalar request fields.

  Preserve enum fields expressed through `allOf` and expose scalar unions without
  turning numeric or boolean values into strings, including when a field is supplied
  as a positional argument. Report validation operations as
  validating rather than creating resources.

- 79ecb72: Resolve required input before showing dry-run previews

  Read piped secret values and prompt for missing required fields during dry runs, just as during execution. Reject missing required body input instead of showing an incomplete successful preview, while continuing to redact secrets and skip authentication and API requests.

  On normal runs, authenticate before prompting for required fields or consuming their piped values.

- 2d61a4c: Accept `@file` values for generated string enum body flags

  Resolve file tokens before checking an enum's allowed choices, so a file containing a valid value works like a literal flag. Continue rejecting file contents outside the enum and preserve the existing choices in help.

- 2eb4b0e: Preserve body account fields independently of path account context

  Restore the required `--excluded-account-id` flag for `cf resource-sharing excluded-recipients create`. Keep the owning account in the URL and send the excluded account as the JSON `account_id`, including in dry-run previews. Honor schema names for body account fields independently of their path names.

  Also restore `--account-id-body` on `cf cloudforce-one threat-intel datasets access groups members create`, `cf cloudforce-one threat-intel events create`, and `cf intel indicator-feeds providers create`. The Intel provider command requires this field: pass `--account-id-body` or include `account_id` in `--body`.

- a0eed39: Upload binary multipart arrays as file parts

  Fix `cf ai to-markdown --file path` to upload under the API's `files` field.
  Accept multiple files with `--files @first.html @second.pdf` or repeated
  `--files` flags, preserving each file's bytes and filename.

- 7619cbd: Normalize generated option names in command metadata

  Use the command builder's kebab-case normalization for option metadata so
  completions and tools advertise the flags accepted by existing commands.

- cc21ffb: Preserve arrays in generated query parameter flags

  Accept multiple values after a query array flag, such as `--ids first second`,
  while retaining support for repeated flags. Parse single values as arrays and
  preserve each operation's repeated-key or comma-separated query serialization.

- bdff477: Preserve every distinct variant description in generated flag help

  Show alternative descriptions when object union variants share a flag, including
  non-enum fields and nested objects. Group identical descriptions and label enum
  alternatives with their values so variant-specific constraints remain clear in
  help and command metadata. Normalize surrounding whitespace before comparing and
  rendering variant descriptions.

- 0a3ae03: Forward arguments to detected development servers

  Pass development-server arguments through `cf dev` when a framework command is
  detected, so Vite projects can use `--port` and `--host`. Preserve arguments after
  `--` and preserve argument boundaries, including paths containing spaces and
  numeric-looking values. Clarify that the selected development server still
  validates which arguments it supports.

- 8c55fb3: Recognize explicit boolean values before commands

  When a global boolean flag or alias is followed by `true` or `false`, treat the literal as its value while identifying the command. This keeps invocations such as `cf --local false complete bash` from receiving the wrong startup behavior.

- 90aaf73: Stop project setup when Wrangler migration does not run

  Commands such as `cf deploy`, `cf build`, and `cf dev` no longer fall back to framework setup when a Wrangler config is present but migration is declined, cannot be prompted for, or needs an explicit config path. This prevents static setup from dropping a Worker's entrypoint and bindings. Run `cf migrate` explicitly before trying again, or use `cf migrate <path>` if multiple Wrangler configs are present. You can also continue using Wrangler.

- ef863e6: Report scopes and expiry for the active whoami credentials

  Omit stored OAuth scopes and expiry when an environment API token supplies the active credentials. Read OAuth metadata after refreshing the token so whoami reports the current grant.

- ee5d0b0: Ignore read-only fields in request validation

  Omit server-provided read-only fields from input flags, prompts, and validation messages, even when shared request/response schemas mark them required. Ignore supplied read-only values during local validation while preserving checks for writable fields.

  Preserve read-only annotations for nested properties and array or tuple items split across sibling `allOf` clauses without applying annotations from unrelated parent fields or tuple positions. Merge read-only annotations for duplicated intersection fields by wire name and retain both schemas of duplicated object fields so generated flags, requirements, and request constants omit response-only fields regardless of member order.

  Omit read-only multipart fields from form flags and required-body checks, and select a writable field for file uploads.

- 3a418af: Migrate a Wrangler config when `cf init` sets up an existing project

  When `cf init` sets up an existing Wrangler project, it now offers to migrate the project's Wrangler config to `cloudflare.config.ts` first, so the project keeps its bindings and settings instead of getting defaults. When it can't go ahead, for example without a terminal or with several Wrangler configs, it stops and says which `cf migrate` command to run.

- 59e5612: Use `cloudflare:workers` exports in the `cf init` starter test

  New Worker projects use `exports.default.fetch()` to test their Worker instead of the deprecated `SELF` API from `cloudflare:test`.

- b0703f6: Show shallow JSON shapes in structured parameter descriptions

  Include wire field names, value types, enum choices, and optional keys in command help and `cf schema` for JSON array and map flags. Abbreviate nested objects with `{...}` and omitted fields or choices with `...more`, simplify redundant alternatives, and show nullable values only where the flag parser accepts them. Omit read-only response fields from the sketches.

- 2d8007d: Fix JSON string highlighting for escaped quotation marks

  Keep the complete string value highlighted when JSON contains escaped quotes
  or backslashes. Non-interactive output remains plain, parseable JSON.

- 8e5f074: Keep required HTTP header parameters out of generated JSON request bodies.

  Flags such as `--if-match` are now sent only as headers rather than also being copied into the body under a generated field name.

- 7283747: Remove the fixed timeout from binary uploads

  Allow binary and multipart uploads to finish without a CLI-imposed request
  deadline, so large R2 objects are not aborted after 30 seconds. Keep the
  standard timeout for other API calls and report SDK timeouts clearly.

- 75f5d9d: Preview local requests in `--local --dry-run`

  Dry runs no longer ignore `--local`. They show the local explorer path and the
  state directory instead of the remote API URL, and they fail with the same
  "no local equivalent" error as a real run when the local runtime has no
  matching route.

- 382b6fb: Preserve body positionals when using `--body`

  Merge positional values into JSON request bodies while keeping required
  positionals mandatory. Reject conflicting values before sending a request or
  showing a dry run.

- 2929e2a: Show where a Wrangler config fails to parse

  Include the filename, line, and column in the migration error so users
  can go directly to the syntax problem.

- 642ab1f: Include multipart form-field flags in command metadata

  Shell completions and `cf tools` schemas now list the flags for multipart form fields, such as `--metadata` on `cf kv keys put` and `--branch` on `cf pages deployments create`. The commands already accepted these flags.

- 398a2e6: Reduce SDK client imports when running API commands.

  Generate narrow runtime imports for SDK error constructors and load the client entry directly, avoiding the API type and resource barrels while preserving error classes and request behavior.

- ac222af: Accept nested object arrays and arrays of arrays as JSON body flags, including `--intent-clauses` and `--query-branches` for priority-intelligence create and update. Require these fields when sibling flags activate their optional parent object.
- 6c67821: Apply body-field argument overrides only to their exact API field path, preventing parent object overrides from changing flattened child flags.
- 57bca06: Validate nested tagged unions when assembling request bodies from flags.

  Preserve branch-specific required fields, closed-object rules, and available
  array limits, including unions selected by enum values without an explicit
  discriminator. Apply the checks to requests and dry-run previews.
  Preserve the alternatives of enclosing unions and retain explicit `--body`
  input as an escape hatch from these projected checks.

- eba97c3: Allow `null` for JSON object-array flags when the API schema permits it. For example, `cf mcp servers update <id> --updated-tools null` resets the tool overrides to absent rather than setting an empty list.
- 30bfe56: Name invalid OAuth scopes and re-authenticate when changing scopes

  Name the specific invalid OAuth scopes when scope validation fails during `cf auth login`.
  When an explicit scope list differs from the existing login's scopes, start a new login flow
  with the requested scopes without requiring `--force`, including when requesting fewer scopes.

- 39dd31e: Show the actual CLI flag names when validating required fields in renamed optional objects.
- b0d81a4: Explain how to migrate legacy Pages Functions when `cf deploy` detects them in CI or a non-interactive run, instead of falling back to a generic missing dev server error.
- d72b855: Honor defaults and argument overrides for path parameters

  Generated commands now honor `x-forge-params` defaults, requiredness, and
  positional placement for path parameters. A defaulted path parameter becomes
  an optional flag, and the default is used in API requests and dry-run previews.

  Defaulted path parameters no longer consume positional arguments, so commands
  can use their resource identifier as the positional while accepting a scope
  override as a flag. Path parameters without an annotated default retain their
  existing behavior unless their requiredness or placement is explicitly overridden.

- 707e9ac: Describe plain-text `--body` correctly in command metadata

  For commands that send `--body` as `text/plain`, command metadata used by
  `cf tools` now gives the same description as `--help` instead of asking for
  raw JSON. This includes media types with parameters such as
  `text/plain;charset=UTF-8`. When no description is provided, both metadata
  and `--help` use plain-text wording.

- f1ac89b: Allow required dependency build scripts in pnpm Worker projects

  `cf init` now writes `pnpm-workspace.yaml` when pnpm is selected, approving the
  `esbuild` and `workerd` build scripts before dependency installation. This also
  applies with `--no-install` so a later `pnpm install` succeeds on pnpm 11 and
  newer.

- 0d3e88b: Allow prebuilt Build Output with a recorded mode to deploy without `--mode`

  Validate the recorded build mode when a command explicitly requests a mode. This lets `cf deploy --prebuilt` use output from Vite and other builders that record their default mode without requiring the user to repeat it. Use the account ID and compliance region recorded in Build Output without reevaluating source config. When the output omits an account ID, use environment or profile account selection in the built region.

- 146c3c1: Preserve existing Worker secrets during `cf deploy`

  Update `@cloudflare/deploy-helpers` to inherit secret bindings from the previous Worker version, including secrets that are not declared in `cloudflare.config.ts`. This prevents a redeploy from removing secrets added through the API or CLI. Align the other workers-sdk packages used by cf with their current releases.

- 1b423f4: Keep `cf previews deploy` available in a generated command group so future schema updates can add Preview API commands without a root registration collision.
- 8747bd9: Allow long-running API operations to finish

  Increase the default API request timeout from 30 to 60 seconds so Workers
  profiling captures can run for the full supported 50 seconds and return their
  results. Apply the same default to SDK and raw-response requests while retaining
  explicit timeout overrides and the exemption for binary and multipart uploads.

- 25a7a62: Finish project command shutdown after the launcher exits

  Keep cf alive during graceful signal shutdown until the command's POSIX process
  group exits or the five-second grace period expires, then force remaining
  descendants to stop. Preserve repeated-interrupt escalation so interrupted dev
  servers release their ports even when their launcher exits first.

- e4fcd8e: Write protobuf API responses as binary output

  Recognize `application/vnd.google.protobuf` responses as binary data so generated
  commands write the raw bytes to stdout instead of decoding them as JSON. This
  allows Worker profiling responses to be redirected to a pprof file.

- 068bde2: Fix `cf deploy` for Python Workers with vendored packages

  Upload Build Output modules under their manifest paths in `cf deploy`,
  `cf workers versions create` and `cf previews deploy` instead of prefixing them
  with `./`. Python Workers use module names as file paths without normalising
  them, and import vendored packages from the `python_modules/` directory. With
  the prefix, the vendored `workers` SDK was not on the import path, so
  `from workers import ...` failed with `No module named 'workers'` (10021).

- a47c63f: Validate enum values in query-array flags

  Preserve choices from inline and referenced array item schemas so invalid
  values are rejected before an API request. Valid single and repeated values
  continue to be passed as arrays, and enum arrays continue to accept
  comma-separated input.

- e966471: Only list delegated environment overrides when `DEBUG` is set

  `cf dev` and `cf build` still announce the framework command they delegate to,
  but the registry and build-output environment variables passed to it are now
  printed only when `DEBUG` is set.

- 5b21733: Keep CLI usage errors concise

  Exit with an error for unknown top-level and nested command names followed by `--help` or `-h`. Show concise errors and italic hints to the relevant help command. Unknown global flags also list the available global flags.

- e966471: Summarize long OAuth scope lists after login

  Show the full OAuth scope list when five or fewer scopes were selected. For
  larger selections, show the scope count and direct users to `cf auth whoami`
  for the complete list.

- 3d4dbc1: Reject local mode for Worker version uploads and trigger deployments

  Fail `cf workers versions create --local` and `cf workers triggers deploy --local` before building or making deployment API requests, including with `--prebuilt` or `--dry-run`. These commands only support remote deployment; their help now explains this restriction instead of advertising local simulation options.

- 526debf: Send header flags on bodyless raw-response commands, including the jurisdiction and conditional headers for `cf r2 objects get`.
- 2ff6a55: Redact API schema-marked sensitive fields in generated `--dry-run` request body previews, including nested values and JSON supplied through `--body`.
- be8fdad: Reduce startup imports for authentication and raw API requests.

  Load token and OAuth helpers independently of the SDK client, and use the SDK error entrypoint for error handling and telemetry.

- 5c2f6cc: Refresh expired OAuth credentials during commands

  Keep long-running commands such as `cf observability tail` authenticated when their OAuth access token expires.

- 327cb9f: Use the configured project's commands on the first `cf dev` or `cf build` after setup

  When `cf dev` or `cf build` set up a project, they kept the commands and environment detected before setup. If setup changes the project's tooling, for example by setting up a Next.js project with vinext, the first run would use the old commands. cf now analyses the project again after setup, as it already did after converting a Wrangler config.

- 57dc71d: Fix `cf registrar registrations check` so positional domains are sent in the request body.

  Allow several domains as separate positional arguments, including in the registrar sandbox command, and show the same body in `--dry-run` output.

- a8b4ba2: Stop suggesting Python and Rust dev servers that don't exist

  When no dev server is installed, `cf dev`, `cf build` and `cf deploy` no longer
  suggest `cloudflare-py-dev-server` or `cloudflare-rs-dev-server`, and no longer
  look for them in `pyproject.toml` or `Cargo.toml`. Neither package is published.

- b4c28e8: Update the generated command surface for `@cloudflare/forge`
  `0.3.0`.
- 71918a0: Update the generated command surface for `@cloudflare/forge` build
  `0d1877431691b07cbe3b042a4b64cb0bd8e81c03`.
- f88b435: Bump the `@cloudflare/forge` pin to build
  `f6720c19250f90fe5b395ef2c38d488aaba31641` (Forge 0.2.0, which moved SDK
  generation under a `generate` subcommand) and invoke the CLI via
  `forge generate` so `pnpm generate` keeps working.
- c84ec6d: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/deploy-helpers`: `0.29.1` → `0.30.0`
  - `@cloudflare/runtime-types`: `0.1.33` → `0.1.34`
  - `@cloudflare/workers-auth`: `0.18.7` → `0.18.8`
  - `miniflare`: `5.20261123.0-beta` → `5.20261123.1-beta`

- f1e1d11: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.9.2` → `0.9.3`
  - `@cloudflare/build-output-utils`: `0.9.9` → `0.9.10`
  - `@cloudflare/cli-shared-helpers`: `0.3.3` → `0.3.4`
  - `@cloudflare/codemods`: `0.7.3` → `0.7.4`
  - `@cloudflare/config`: `0.30.1` → `0.30.2`
  - `@cloudflare/containers-shared`: `0.23.8` → `0.23.9`
  - `@cloudflare/deploy-helpers`: `0.25.0` → `0.26.0`
  - `@cloudflare/runtime-types`: `0.1.22` → `0.1.23`
  - `@cloudflare/workers-auth`: `0.15.6` → `0.16.0`
  - `@cloudflare/workers-utils`: `0.51.1` → `0.52.0`
  - `miniflare`: `5.20261103.0-beta` → `5.20261104.0-beta`

- 00b7d2a: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/containers-shared`: `0.21.7` → `0.22.0`
  - `@cloudflare/deploy-helpers`: `0.20.3` → `0.20.4`

- 505ecaf: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.13.1` → `0.13.2`
  - `@cloudflare/build-output-utils`: `1.0.0-rc.1` → `1.0.0-rc.2`
  - `@cloudflare/cli-shared-helpers`: `0.3.10` → `0.3.11`
  - `@cloudflare/codemods`: `0.8.1` → `0.8.2`
  - `@cloudflare/config`: `1.0.0-rc.1` → `1.0.0-rc.2`
  - `@cloudflare/containers-shared`: `0.26.3` → `0.27.0`
  - `@cloudflare/deploy-helpers`: `0.27.2` → `0.28.0`
  - `@cloudflare/runtime-types`: `0.1.30` → `0.1.31`
  - `@cloudflare/workers-auth`: `0.18.4` → `0.18.5`
  - `@cloudflare/workers-utils`: `0.54.2` → `0.55.0`
  - `miniflare`: `5.20261117.0-beta` → `5.20261118.0-beta`

- 15af676: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.7.9` → `0.7.10`
  - `@cloudflare/build-output-utils`: `0.9.2` → `0.9.3`
  - `@cloudflare/config`: `0.26.0` → `0.27.0`
  - `@cloudflare/containers-shared`: `0.22.0` → `0.22.1`
  - `@cloudflare/deploy-helpers`: `0.20.4` → `0.21.0`
  - `@cloudflare/runtime-types`: `0.1.11` → `0.1.12`
  - `miniflare`: `5.20261012.0-beta` → `5.20261012.1-beta`

- 43bedb4: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.13.4` → `0.13.5`
  - `@cloudflare/build-output-utils`: `1.0.0-rc.4` → `1.0.0-rc.5`
  - `@cloudflare/cli-shared-helpers`: `0.3.13` → `0.3.14`
  - `@cloudflare/codemods`: `0.9.1` → `0.10.0`
  - `@cloudflare/config`: `1.0.0-rc.4` → `1.0.0-rc.5`
  - `@cloudflare/containers-shared`: `0.27.2` → `0.28.0`
  - `@cloudflare/deploy-helpers`: `0.30.0` → `0.31.0`
  - `@cloudflare/runtime-types`: `0.1.34` → `0.1.35`
  - `@cloudflare/workers-auth`: `0.18.8` → `0.19.0`
  - `@cloudflare/workers-utils`: `0.57.0` → `0.58.0`
  - `miniflare`: `5.20261123.1-beta` → `5.20261127.0-beta`

- a0a6386: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.14.0` → `0.15.0`
  - `@cloudflare/build-output-utils`: `1.0.0-rc.6` → `1.0.0-rc.7`
  - `@cloudflare/cli-shared-helpers`: `0.4.0` → `0.4.1`
  - `@cloudflare/codemods`: `0.11.0` → `0.11.1`
  - `@cloudflare/config`: `1.0.0-rc.5` → `1.0.0-rc.6`
  - `@cloudflare/containers-shared`: `0.28.1` → `0.28.2`
  - `@cloudflare/deploy-helpers`: `0.32.0` → `0.32.1`
  - `@cloudflare/runtime-types`: `0.1.36` → `0.1.37`
  - `@cloudflare/workers-auth`: `0.19.1` → `0.19.2`
  - `@cloudflare/workers-utils`: `0.59.0` → `0.60.0`
  - `miniflare`: `5.20261127.1-beta` → `5.20261129.0-beta`

- 4d8895f: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.9.3` → `0.10.0`
  - `@cloudflare/build-output-utils`: `0.9.10` → `0.9.11`
  - `@cloudflare/cli-shared-helpers`: `0.3.4` → `0.3.5`
  - `@cloudflare/codemods`: `0.7.4` → `0.7.5`
  - `@cloudflare/config`: `0.30.2` → `0.31.0`
  - `@cloudflare/containers-shared`: `0.23.9` → `0.24.0`
  - `@cloudflare/deploy-helpers`: `0.26.0` → `0.26.1`
  - `@cloudflare/runtime-types`: `0.1.23` → `0.1.24`
  - `@cloudflare/workers-utils`: `0.52.0` → `0.52.1`
  - `miniflare`: `5.20261104.0-beta` → `5.20261109.0-beta`

- 5db5ab3: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.8.1` → `0.8.2`
  - `@cloudflare/build-output-utils`: `0.9.5` → `0.9.6`
  - `@cloudflare/cli-shared-helpers`: `0.2.9` → `0.2.10`
  - `@cloudflare/codemods`: `0.6.1` → `0.7.0`
  - `@cloudflare/config`: `0.28.1` → `0.29.0`
  - `@cloudflare/containers-shared`: `0.23.3` → `0.23.4`
  - `@cloudflare/deploy-helpers`: `0.24.1` → `0.24.2`
  - `@cloudflare/runtime-types`: `0.1.17` → `0.1.18`
  - `@cloudflare/workers-auth`: `0.15.1` → `0.15.2`
  - `@cloudflare/workers-utils`: `0.49.0` → `0.50.0`
  - `miniflare`: `5.20261023.1-beta` → `5.20261023.2-beta`

- a4ed6f5: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.12.0` → `0.12.1`
  - `@cloudflare/build-output-utils`: `0.9.13` → `0.9.14`
  - `@cloudflare/cli-shared-helpers`: `0.3.7` → `0.3.8`
  - `@cloudflare/codemods`: `0.7.7` → `0.7.8`
  - `@cloudflare/config`: `0.32.0` → `0.32.1`
  - `@cloudflare/containers-shared`: `0.26.0` → `0.26.1`
  - `@cloudflare/deploy-helpers`: `0.26.4` → `0.27.0`
  - `@cloudflare/runtime-types`: `0.1.27` → `0.1.28`
  - `@cloudflare/workers-auth`: `0.18.1` → `0.18.2`
  - `@cloudflare/workers-utils`: `0.53.1` → `0.54.0`
  - `miniflare`: `5.20261110.2-beta` → `5.20261113.0-beta`

- 04aa606: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.10.0` → `0.11.0`
  - `@cloudflare/codemods`: `0.7.5` → `0.7.6`
  - `@cloudflare/runtime-types`: `0.1.24` → `0.1.25`

- b184b92: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.13.3` → `0.13.4`
  - `@cloudflare/build-output-utils`: `1.0.0-rc.3` → `1.0.0-rc.4`
  - `@cloudflare/cli-shared-helpers`: `0.3.12` → `0.3.13`
  - `@cloudflare/codemods`: `0.9.0` → `0.9.1`
  - `@cloudflare/config`: `1.0.0-rc.3` → `1.0.0-rc.4`
  - `@cloudflare/containers-shared`: `0.27.1` → `0.27.2`
  - `@cloudflare/deploy-helpers`: `0.29.0` → `0.29.1`
  - `@cloudflare/runtime-types`: `0.1.32` → `0.1.33`
  - `@cloudflare/workers-auth`: `0.18.6` → `0.18.7`
  - `@cloudflare/workers-utils`: `0.56.0` → `0.57.0`
  - `miniflare`: `5.20261119.0-beta` → `5.20261123.0-beta`

- 3f3a6af: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.9.1` → `0.9.2`
  - `@cloudflare/build-output-utils`: `0.9.8` → `0.9.9`
  - `@cloudflare/cli-shared-helpers`: `0.3.2` → `0.3.3`
  - `@cloudflare/codemods`: `0.7.2` → `0.7.3`
  - `@cloudflare/config`: `0.30.0` → `0.30.1`
  - `@cloudflare/containers-shared`: `0.23.7` → `0.23.8`
  - `@cloudflare/deploy-helpers`: `0.24.5` → `0.25.0`
  - `@cloudflare/runtime-types`: `0.1.21` → `0.1.22`
  - `@cloudflare/workers-auth`: `0.15.5` → `0.15.6`
  - `@cloudflare/workers-utils`: `0.51.0` → `0.51.1`
  - `miniflare`: `5.20261102.0-beta` → `5.20261103.0-beta`

- 768a01d: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/codemods`: `0.5.0` → `0.5.1`
  - `@cloudflare/containers-shared`: `0.22.1` → `0.23.0`
  - `@cloudflare/deploy-helpers`: `0.21.0` → `0.22.0`
  - `@cloudflare/runtime-types`: `0.1.12` → `0.1.13`
  - `miniflare`: `5.20261012.1-beta` → `5.20261019.0-beta`

- 09c9303: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.7.11` → `0.8.0`
  - `@cloudflare/build-output-utils`: `0.9.3` → `0.9.4`
  - `@cloudflare/cli-shared-helpers`: `0.2.7` → `0.2.8`
  - `@cloudflare/codemods`: `0.5.1` → `0.6.0`
  - `@cloudflare/config`: `0.27.0` → `0.28.0`
  - `@cloudflare/containers-shared`: `0.23.1` → `0.23.2`
  - `@cloudflare/deploy-helpers`: `0.22.1` → `0.23.0`
  - `@cloudflare/runtime-types`: `0.1.14` → `0.1.15`
  - `@cloudflare/workers-auth`: `0.14.1` → `0.15.0`
  - `@cloudflare/workers-utils`: `0.47.3` → `0.48.0`
  - `miniflare`: `5.20261019.1-beta` → `5.20261019.2-beta`

- 94f416e: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.15.0` → `0.17.0`
  - `@cloudflare/build-output-utils`: `1.0.0-rc.7` → `1.0.0-rc.9`
  - `@cloudflare/cli-shared-helpers`: `0.4.1` → `0.4.3`
  - `@cloudflare/containers-shared`: `0.28.2` → `0.28.4`
  - `@cloudflare/deploy-helpers`: `0.32.1` → `0.33.1`
  - `@cloudflare/workers-auth`: `0.19.2` → `0.19.4`
  - `@cloudflare/workers-utils`: `0.60.0` → `0.62.0`

- a7f874a: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.11.0` → `0.11.1`
  - `@cloudflare/build-output-utils`: `0.9.12` → `0.9.13`
  - `@cloudflare/cli-shared-helpers`: `0.3.6` → `0.3.7`
  - `@cloudflare/codemods`: `0.7.6` → `0.7.7`
  - `@cloudflare/config`: `0.31.1` → `0.32.0`
  - `@cloudflare/containers-shared`: `0.25.0` → `0.26.0`
  - `@cloudflare/deploy-helpers`: `0.26.2` → `0.26.3`
  - `@cloudflare/runtime-types`: `0.1.25` → `0.1.26`
  - `@cloudflare/workers-auth`: `0.18.0` → `0.18.1`
  - `@cloudflare/workers-utils`: `0.53.0` → `0.53.1`
  - `miniflare`: `5.20261110.0-beta` → `5.20261110.1-beta`

- 3043819: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.8.3` → `0.9.0`
  - `@cloudflare/build-output-utils`: `0.9.6` → `0.9.7`
  - `@cloudflare/cli-shared-helpers`: `0.3.0` → `0.3.1`
  - `@cloudflare/codemods`: `0.7.0` → `0.7.1`
  - `@cloudflare/config`: `0.29.0` → `0.29.1`
  - `@cloudflare/containers-shared`: `0.23.5` → `0.23.6`
  - `@cloudflare/deploy-helpers`: `0.24.3` → `0.24.4`
  - `@cloudflare/runtime-types`: `0.1.19` → `0.1.20`
  - `@cloudflare/workers-auth`: `0.15.3` → `0.15.4`
  - `@cloudflare/workers-utils`: `0.50.1` → `0.50.2`
  - `miniflare`: `5.20261023.3-beta` → `5.20261101.0-beta`

- 02663da: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.7.10` → `0.7.11`
  - `@cloudflare/cli-shared-helpers`: `0.2.6` → `0.2.7`
  - `@cloudflare/containers-shared`: `0.23.0` → `0.23.1`
  - `@cloudflare/deploy-helpers`: `0.22.0` → `0.22.1`
  - `@cloudflare/runtime-types`: `0.1.13` → `0.1.14`
  - `@cloudflare/workers-auth`: `0.14.0` → `0.14.1`
  - `@cloudflare/workers-utils`: `0.47.2` → `0.47.3`
  - `miniflare`: `5.20261019.0-beta` → `5.20261019.1-beta`

- 119b2a4: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/deploy-helpers`: `0.24.0` → `0.24.1`
  - `@cloudflare/runtime-types`: `0.1.16` → `0.1.17`

- aadb529: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.13.0` → `0.13.1`
  - `@cloudflare/build-output-utils`: `1.0.0-rc.0` → `1.0.0-rc.1`
  - `@cloudflare/cli-shared-helpers`: `0.3.9` → `0.3.10`
  - `@cloudflare/codemods`: `0.8.0` → `0.8.1`
  - `@cloudflare/config`: `1.0.0-rc.0` → `1.0.0-rc.1`
  - `@cloudflare/containers-shared`: `0.26.2` → `0.26.3`
  - `@cloudflare/deploy-helpers`: `0.27.1` → `0.27.2`
  - `@cloudflare/runtime-types`: `0.1.29` → `0.1.30`
  - `@cloudflare/workers-auth`: `0.18.3` → `0.18.4`
  - `@cloudflare/workers-utils`: `0.54.1` → `0.54.2`
  - `miniflare`: `5.20261116.0-beta` → `5.20261117.0-beta`

- bc1347e: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.13.5` → `0.14.0`
  - `@cloudflare/build-output-utils`: `1.0.0-rc.5` → `1.0.0-rc.6`
  - `@cloudflare/cli-shared-helpers`: `0.3.14` → `0.4.0`
  - `@cloudflare/codemods`: `0.10.0` → `0.11.0`
  - `@cloudflare/containers-shared`: `0.28.0` → `0.28.1`
  - `@cloudflare/deploy-helpers`: `0.31.0` → `0.32.0`
  - `@cloudflare/runtime-types`: `0.1.35` → `0.1.36`
  - `@cloudflare/workers-auth`: `0.19.0` → `0.19.1`
  - `@cloudflare/workers-utils`: `0.58.0` → `0.59.0`
  - `miniflare`: `5.20261127.0-beta` → `5.20261127.1-beta`

- 0569848: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.8.2` → `0.8.3`
  - `@cloudflare/cli-shared-helpers`: `0.2.10` → `0.3.0`
  - `@cloudflare/containers-shared`: `0.23.4` → `0.23.5`
  - `@cloudflare/deploy-helpers`: `0.24.2` → `0.24.3`
  - `@cloudflare/runtime-types`: `0.1.18` → `0.1.19`
  - `@cloudflare/workers-auth`: `0.15.2` → `0.15.3`
  - `@cloudflare/workers-utils`: `0.50.0` → `0.50.1`
  - `miniflare`: `5.20261023.2-beta` → `5.20261023.3-beta`

- 09758be: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.11.1` → `0.12.0`
  - `@cloudflare/deploy-helpers`: `0.26.3` → `0.26.4`
  - `@cloudflare/runtime-types`: `0.1.26` → `0.1.27`
  - `miniflare`: `5.20261110.1-beta` → `5.20261110.2-beta`

- 255cd26: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.8.0` → `0.8.1`
  - `@cloudflare/build-output-utils`: `0.9.4` → `0.9.5`
  - `@cloudflare/cli-shared-helpers`: `0.2.8` → `0.2.9`
  - `@cloudflare/codemods`: `0.6.0` → `0.6.1`
  - `@cloudflare/config`: `0.28.0` → `0.28.1`
  - `@cloudflare/containers-shared`: `0.23.2` → `0.23.3`
  - `@cloudflare/deploy-helpers`: `0.23.0` → `0.24.0`
  - `@cloudflare/runtime-types`: `0.1.15` → `0.1.16`
  - `@cloudflare/workers-auth`: `0.15.0` → `0.15.1`
  - `@cloudflare/workers-utils`: `0.48.0` → `0.49.0`
  - `miniflare`: `5.20261019.2-beta` → `5.20261023.0-beta`

- 974dfbb: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.13.2` → `0.13.3`
  - `@cloudflare/build-output-utils`: `1.0.0-rc.2` → `1.0.0-rc.3`
  - `@cloudflare/cli-shared-helpers`: `0.3.11` → `0.3.12`
  - `@cloudflare/codemods`: `0.8.2` → `0.9.0`
  - `@cloudflare/config`: `1.0.0-rc.2` → `1.0.0-rc.3`
  - `@cloudflare/containers-shared`: `0.27.0` → `0.27.1`
  - `@cloudflare/deploy-helpers`: `0.28.0` → `0.29.0`
  - `@cloudflare/runtime-types`: `0.1.31` → `0.1.32`
  - `@cloudflare/workers-auth`: `0.18.5` → `0.18.6`
  - `@cloudflare/workers-utils`: `0.55.0` → `0.56.0`
  - `miniflare`: `5.20261118.0-beta` → `5.20261119.0-beta`

- 5953756: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.9.0` → `0.9.1`
  - `@cloudflare/build-output-utils`: `0.9.7` → `0.9.8`
  - `@cloudflare/cli-shared-helpers`: `0.3.1` → `0.3.2`
  - `@cloudflare/codemods`: `0.7.1` → `0.7.2`
  - `@cloudflare/config`: `0.29.1` → `0.30.0`
  - `@cloudflare/containers-shared`: `0.23.6` → `0.23.7`
  - `@cloudflare/deploy-helpers`: `0.24.4` → `0.24.5`
  - `@cloudflare/runtime-types`: `0.1.20` → `0.1.21`
  - `@cloudflare/workers-auth`: `0.15.4` → `0.15.5`
  - `@cloudflare/workers-utils`: `0.50.2` → `0.51.0`
  - `miniflare`: `5.20261101.0-beta` → `5.20261102.0-beta`

- 12fddf0: Require input for mandatory plain-text request bodies

  Reject commands that omit a required plain-text body before authentication or API requests. Accept either `--body` or `--file`, preserve explicitly supplied empty raw bodies, and mention both input options in upload validation errors. Reject explicitly supplied empty file paths for raw and multipart uploads.

- c126d2e: Retain Container images for repeated Build Output uploads

  Keep local image tags referenced by saved Build Output after successful deploys
  and Worker version uploads. Reusing that output with `--prebuilt` now succeeds
  for both standard Containers and Durable Object-managed Containers.

- be0408a: Skip project files by default when deploying a static directory.

  `cf deploy`, `cf previews deploy`, and `cf workers versions create` use the same ignore rules as a scaffolded project when given a directory without an `.assetsignore`. When those defaults skip assets, the CLI shows the rules and the number of skipped paths. Add your own `.assetsignore`, even an empty one, to replace the defaults. Set `DEBUG=1` to see individual skipped paths.

  Rules such as `/functions`, `/_worker.js`, `/_routes.json`, `/package.json`, and `/tsconfig.json` are relative to the directory you pass. Use a custom `.assetsignore` if those names are intentional static content. If you need server-side code, omit the directory and use a delegated build instead.

- aa0ee04: Correct generated validation for nested optional request-body objects.

  Required fields are now enforced only when their containing object is supplied. This prevents flags in sibling objects from incorrectly requiring one another and keeps defaults from creating absent optional objects.

  Raw `--body` requests continue to bypass validation for individual body flags.

- f3ebc1e: Expose pagination metadata on stderr

  Print the API's `result_info`, including cursors and page counts, on stderr so
  list results can be paged with `--cursor` or the endpoint's page flags. Keep
  stdout payloads unchanged for scripts, preserve metadata for object results
  and passthrough requests, and suppress the notice with `--quiet`.

- d4a5d17: Skip reading the compliance region from the config file when it is set in the environment

  Resolve `CLOUDFLARE_COMPLIANCE_REGION` before project settings, matching the existing account ID priority. Commands with both `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_COMPLIANCE_REGION` no longer evaluate a `cloudflare.config.ts` file solely to establish API context.

- da1c7d9: Scaffold missing TypeScript project files during setup

  When setup generates `cloudflare.config.ts` for an existing project, it also creates a missing `package.json` or `tsconfig.json` and installs the required tooling. Existing scripts and compiler settings are preserved.

- 8605a4b: Redact header values outside a safe diagnostic allowlist, regardless of log sanitization settings.

  Strip `X-Auth-Key` alongside `Authorization` when forwarding requests to local services.

- e43963e: Send API requests through a thin client instead of the generated SDK

  Generated and hand-written commands now send their requests through a small
  built-in client rather than a generated TypeScript SDK, which shrinks the
  package. Commands send the same requests as before, with one exception:
  commands that build their JSON body from flags now always send it, as `{}`
  when no body flags are passed, instead of sometimes sending no body.

- 350c808: Preserve alternative-specific requirements in generated body flags

  Keep nested fields with the same name distinct when deriving `oneOf` constraints. Workers VPC service flags now require only the tunnel for the selected host alternative and accept dual-stack IPv4 and IPv6 hosts.

  Reject incompatible flag combinations only when no alternative supports them and the variants declare required fields. Keep all-optional configuration updates compatible with cleanup payloads that combine settings from different alternatives.

- 697f531: Preserve the installed `cf` binary when `cf self-update` is interrupted

  Press Ctrl+C to cancel an update and let the package manager finish cleaning up. If `cf` is unavailable afterward, use the printed reinstall command. Healthy global npm installations no longer reinstall the version they already have.

- adf3373: Update autoconfig and codemods for setup and migration fixes

  Use the autoconfig release that generates `cf workers types` for cf projects. Use the codemods release that reports Vite source map and asset migration guidance accurately.

- 74fcc87: Support global Vite+ installs in `cf update`

  `cf update` now recognises a cf installed with `vp add -g cf` and updates it with Vite+, including installs pinned to a specific version.

- 8782301: Update Workers authentication to the latest release

  Use `@cloudflare/workers-auth` 0.11.0 for cf's bundled authentication flows.

- 1de7b1b: Validate `--body` before authenticating or confirming

  Commands now parse `--body`, and enforce its item limit, before
  authenticating or showing a confirmation prompt. A malformed body or an
  unreadable `@file` therefore fails straight away, without a login or account
  lookup first and without asking you to confirm a destructive action. On JSON
  endpoints, an empty `--body ""` is now rejected as invalid JSON instead of
  being ignored, and `--dry-run` shows the `--file` path for raw-body uploads.
  Multipart flags still keep `--body` literal, and `--file` still takes
  precedence over `--body`; early validation only parses a body the command
  will send.

- 16cd290: Fix scoped API token validity reporting in `cf auth whoami`

  Check the token verification status so restricted user and account detail
  endpoints do not make an active token appear invalid. Report unknown validity
  when none of the available checks can establish the token's status.

- 8797f9a: Run Vite development and build commands for Next.js projects that have vinext installed.
- a02886b: Launch Node delegates through tinyexec on Windows

  Wrangler and Vite delegation now works for `cf dev`, `cf build`, and
  build-backed deploy commands without `spawn EFTYPE`. tinyexec uses the delegates'
  Node shebangs on Windows and preserves argument boundaries without a shell.

- fed10c4: Exit cleanly after Ctrl+C when a framework command runs through npm on Windows

  `cf dev`, `cf build`, and `cf init` now start `npm` and `npx` commands through
  npm's CLI script instead of the `npm.cmd` and `npx.cmd` launchers. Those
  launchers keep a batch file running, so pressing Ctrl+C left cf waiting at
  cmd's "Terminate batch job (Y/N)?" prompt after the dev server had stopped.

- 6f7814d: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/runtime-types`: `0.1.37` → `0.2.0`
  - `miniflare`: `5.20261129.0-beta` → `5.20261203.0-beta`

- a54e630: Write Preview deployment results for Workers Builds

  Append successful `cf previews deploy` results to the output file configured by
  `WRANGLER_OUTPUT_FILE_DIRECTORY` or `WRANGLER_OUTPUT_FILE_PATH`, including the
  selected Worker name and timestamp. This lets Workers Builds display Preview
  and deployment URLs, including when the command uses `--quiet`.

## 1.0.0-rc.9

### Minor Changes

- c349e5f: Reject unsupported OpenNext builds before project setup

  Breaking change: `cf` now rejects unsupported OpenNext build paths before changing project files. Migrate to vinext to build with `cf`. Deployments using valid prebuilt artifacts still work.

- e208861: Rename `cf update` to `cf self-update` and add `cf self-upgrade` as an alias

  The primary command for updating the running `cf` installation is now `cf self-update`. `cf self-upgrade` and `cf update` remain available as hidden aliases (`cf update` prints a short notice pointing to `cf self-update` unless `--quiet` is passed).

- 226c5b4: Update the generated command surface for Cloudflare API schemas revision
  `8cca8c91c67d4b9a1488a56665ad1da6f839f2f6`.
- e38e90d: Update the generated command surface for Cloudflare API schemas revision
  `94836d3213db40cb445fe3bbd9fad036498eb040`.
- 2c23273: Update the generated command surface for Cloudflare API schemas revision
  `c2cb5ab00a5c00a374521bfce39b58dd3ee4b516`.
- 4639091: Update the generated command surface for Cloudflare API schemas revision
  `dad3e59883c0527995d3896dae82970383b19e45`.

### Patch Changes

- 59e5612: Use `cloudflare:workers` exports in the `cf init` starter test

  New Worker projects use `exports.default.fetch()` to test their Worker instead of the deprecated `SELF` API from `cloudflare:test`.

- 2929e2a: Show where a Wrangler config fails to parse

  Include the filename, line, and column in the migration error so users
  can go directly to the syntax problem.

## 1.0.0-rc.8

### Minor Changes

- b48ee28: Run project setup when migrating a Wrangler project

  `cf migrate`, and the migration that `cf dev`, `cf build` and `cf deploy` offer, now detect the project, migrate its Worker settings to `cloudflare.config.ts`, run project setup, then migrate its build settings for the bundler that setup chose. `--bundler` applies when setup doesn't require a bundler, and `--no-install` skips setup along with installs.

- c72e06f: Add `cf durable-objects export`

  Download a SQLite-backed Durable Object's database as a single SQLite file
  without waking the object. Name the object as your code does, by Worker, class
  and name, or pass `--id` for objects created with `newUniqueId()`.

- 72dc28d: Refine the `cf migrate` options

  `cf migrate` now takes the Wrangler config as `--wrangler-config <file>` instead of a positional argument, and still uses the one in the current directory without it. `--bundler` and `--no-install` are removed: it always installs what the project needs, and uses the bundler that project setup requires, or the detected one.

- c69aac2: Remove the `cf init workers` subcommand

  This is a breaking change: `cf init workers` now initializes a directory named `workers` instead of running a separate Workers initializer. The subcommand did the same thing as `cf init`, but it took the name `workers` away from the `[directory]` positional, and each new product subcommand would have taken another. Use `cf init [directory]` instead.

- 9f81826: Require approval before `cf deploy` replaces an active Worker traffic split with a 100% rollout. Confirm the replacement in a terminal or pass `--force` to deploy without prompting. Declining keeps the existing split and exits with a nonzero status. Dry runs remain offline and explain what a real deploy would change.
- e99cb94: Update the generated command surface for Cloudflare API schemas revision
  `07fcde7a436f7bbdd9acf8f4afd39ff74674c803`.

  Breaking CLI changes: the old command paths are no longer available. Update
  scripts to use the following replacements:

  - `cf queues consumers update` → `cf queues consumers replace`.
  - Under `cf pay-per-crawl zones`, replace `get-can-be-enabled`,
    `query-can-be-enabled`, and `set-can-be-enabled` with `eligibility get`,
    `eligibility bulk-get`, and `eligibility bulk-edit`, respectively.
  - Under `cf pay-per-use zones`, replace `get-configuration` and
    `update-configuration` with `configuration get` and `configuration edit`,
    and replace `get-can-be-enabled` and `set-can-be-enabled` with
    `eligibility get` and `eligibility bulk-edit`, respectively.
  - Under `cf pay-per-use`, replace `operator get-configuration`,
    `operator update-configuration`, and `operator set-configuration` with
    `buyer configuration get`, `buyer configuration edit`, and
    `buyer configuration replace`, respectively.
  - Under `cf pay-per-use`, replace `agreements create` and `agreements list`
    with `deals create` and `deals list`, respectively.

- 6cd9fdb: Update the generated command surface for Cloudflare API schemas revision
  `22fce94bb53c351fa398c0e1352409cb4e8b6160`.
- d4c236d: Update the generated command surface for Cloudflare API schemas revision
  `23b96e30941ce8affc503744ca9fc5170ef24ed1`.
- a32ef88: Update the generated command surface for Cloudflare API schemas revision
  `33397eca8a26d5546f12f0f79dd24673e8cf2b47`.

  Breaking change: `cf intel attack-surface-report issue-types get` is now
  `cf intel attack-surface-report issue-types list`. The old name is not an
  alias, so update scripts to use `list`.

- ccca31a: Update the generated command surface for Cloudflare API schemas revision
  `36553383f72756b785285e07aec55e1a9aa952e9`.

  Breaking change: two Workers Builds commands were renamed without compatibility
  aliases. Update scripts to use the new commands:

  - `cf builds deploy-hooks update` → `cf builds deploy-hooks replace`
  - `cf builds previews update` → `cf builds previews edit`

- 8b6bc5f: Update the generated command surface for Cloudflare API schemas revision
  `449452845eabe32177d267a91d6951a3ec8ccd4e`.

  **Breaking:** Seven `cf r2 buckets` commands have been renamed without aliases.
  Update scripts to use the new names:

  - `cf r2 buckets cors update` → `cf r2 buckets cors replace`
  - `cf r2 buckets domains custom update` → `cf r2 buckets domains custom edit`
  - `cf r2 buckets domains managed update` → `cf r2 buckets domains managed replace`
  - `cf r2 buckets event-notifications update` → `cf r2 buckets event-notifications create`
  - `cf r2 buckets lifecycle update` → `cf r2 buckets lifecycle replace`
  - `cf r2 buckets local-uploads update` → `cf r2 buckets local-uploads replace`
  - `cf r2 buckets locks update` → `cf r2 buckets locks replace`

- f23d2e0: Update the generated command surface for Cloudflare API schemas revision
  `499383a59d1a5cd801743d43cfec8f291b8e1375`.

  Breaking changes for scripts:

  - Replace `cf tunnels hostnames create|delete|edit|get|list` with the corresponding `cf mesh nodes hostnames` or `cf zero-trust devices hostnames` subcommand, according to the tunnel type.
  - Replace `cf magic-transit ipsec-tunnels psk-generate` with `cf magic-transit ipsec-tunnels psk generate`, and `psk-set` with `psk bulk-set`.
  - Replace `cf magic-transit routes empty` with `cf magic-transit routes bulk-delete`.
  - Remove `--site-insights-sharing-enabled` from `cf bot-management update` invocations; this flag is no longer available.

- 02d7fe4: Update the generated command surface for Cloudflare API schemas revision
  `4f22ea7c0d279a3b0e4903c04b851d383fc10771`.

  Breaking change: Rename `cf stream webhooks update` to `cf stream webhooks replace`.
  There is no alias for the old name. Update scripts to use the new command name;
  the flags and API endpoint are unchanged.

- b57bd05: Update the generated command surface for Cloudflare API schemas revision
  `648ac278ca890f8f23a37c68b6e02ad1fae3c8bb`.
- eb7222c: Update the generated command surface for Cloudflare API schemas revision
  `6ec8f104045b1c32c5f2e58975fb32f274d403a6`.

  **Breaking changes:** Update scripts that use these `cf cloudforce-one` commands:

  - Replace `update` with `edit` under `priority-intelligence interests`, `threat-intel datasets`, `threat-intel events` (including `categories`, `legacy raw`, and `queries`), `threat-intel indicators` (including `relationships`), `threat-intel tags` (including `categories` and `relationships`), and `threat-signals feeds` and `skills`.
  - Replace `priority-intelligence matches update` with `priority-intelligence matches triage`.
  - Replace `threat-signals articles mark-read` and `bulk-mark-read` with `edit` and `bulk-edit`, respectively.
  - Replace `threat-intel events bulk-update` with `threat-intel events bulk-edit`.
  - Replace `threat-intel events delete <dataset-id>` with `threat-intel events bulk-delete --dataset-id <dataset-id>`.
  - Pass numeric values to `--page` and `--per-page` on `requests messages list`.

  `cf brand-protection urls get` and `cf brand-protection urls submit` have been removed, with no direct CLI replacements.

- 143eba5: Update the generated command surface for Cloudflare API schemas revision
  `9533eb9d2f102c354b4e4546297678c0c7b807e7`.
- 52808b7: Update the generated command surface for Cloudflare API schemas revision
  `ac1818b346eda5d52ce15ba63cd940fa820bbda8`.

  **Breaking:** Replace `cf firewall payload-logging update` with
  `cf firewall payload-logging replace` in scripts and automation. The old
  command has no alias. The command flags and API request are unchanged.

- b20e692: Update the generated command surface for Cloudflare API schemas revision
  `b8648f7b4ac399dfb7a8ec0a55a1e834f56ac5a4`.
- 1cb1ee1: Update the generated command surface for Cloudflare API schemas revision
  `e670d81563db04251a7f499618c723f196f356cc`.

### Patch Changes

- 0d7643d: Report an invalid `cloudflare.config.ts` in the same format as the Vite plugin and Wrangler

  Each problem is now shown as a `✖` message followed by its `→ at` path, under an ``Invalid `cloudflare.config.ts`:`` heading, instead of as a `- path: message` list. `@cloudflare/config` now formats these errors itself, so cf, the Vite plugin, the Vitest plugin and Wrangler all show the same message.

- 631de42: Keep `--body` help explicit about raw JSON input.

  Generated commands that accept JSON now describe what the flag expects, followed by any API-specific request-body guidance.

- b719948: Remove unused `blake3-wasm` runtime dependency

  `@cloudflare/deploy-helpers` switched to `@cloudflare/workers-utils/asset-hash`
  (inlined `hash-wasm`), so `cf` no longer needs `blake3-wasm` at runtime or in
  its bundle externals.

- c5d68e2: Accept the `us` jurisdiction in `cf durable-objects export`

  `--jurisdiction` now takes `us`, a documented Durable Objects jurisdiction, alongside `eu`, `fedramp` and `none`.

- 3a418af: Migrate a Wrangler config when `cf init` sets up an existing project

  When `cf init` sets up an existing Wrangler project, it now offers to migrate the project's Wrangler config to `cloudflare.config.ts` first, so the project keeps its bindings and settings instead of getting defaults. When it can't go ahead, for example without a terminal or with several Wrangler configs, it stops and says which `cf migrate` command to run.

- 75f5d9d: Preview local requests in `--local --dry-run`

  Dry runs no longer ignore `--local`. They show the local explorer path and the
  state directory instead of the remote API URL, and they fail with the same
  "no local equivalent" error as a real run when the local runtime has no
  matching route.

- a8b4ba2: Stop suggesting Python and Rust dev servers that don't exist

  When no dev server is installed, `cf dev`, `cf build` and `cf deploy` no longer
  suggest `cloudflare-py-dev-server` or `cloudflare-rs-dev-server`, and no longer
  look for them in `pyproject.toml` or `Cargo.toml`. Neither package is published.

- a0a6386: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.14.0` → `0.15.0`
  - `@cloudflare/build-output-utils`: `1.0.0-rc.6` → `1.0.0-rc.7`
  - `@cloudflare/cli-shared-helpers`: `0.4.0` → `0.4.1`
  - `@cloudflare/codemods`: `0.11.0` → `0.11.1`
  - `@cloudflare/config`: `1.0.0-rc.5` → `1.0.0-rc.6`
  - `@cloudflare/containers-shared`: `0.28.1` → `0.28.2`
  - `@cloudflare/deploy-helpers`: `0.32.0` → `0.32.1`
  - `@cloudflare/runtime-types`: `0.1.36` → `0.1.37`
  - `@cloudflare/workers-auth`: `0.19.1` → `0.19.2`
  - `@cloudflare/workers-utils`: `0.59.0` → `0.60.0`
  - `miniflare`: `5.20261127.1-beta` → `5.20261129.0-beta`

- 94f416e: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.15.0` → `0.17.0`
  - `@cloudflare/build-output-utils`: `1.0.0-rc.7` → `1.0.0-rc.9`
  - `@cloudflare/cli-shared-helpers`: `0.4.1` → `0.4.3`
  - `@cloudflare/containers-shared`: `0.28.2` → `0.28.4`
  - `@cloudflare/deploy-helpers`: `0.32.1` → `0.33.1`
  - `@cloudflare/workers-auth`: `0.19.2` → `0.19.4`
  - `@cloudflare/workers-utils`: `0.60.0` → `0.62.0`

- be0408a: Skip project files by default when deploying a static directory.

  `cf deploy`, `cf previews deploy`, and `cf workers versions create` use the same ignore rules as a scaffolded project when given a directory without an `.assetsignore`. When those defaults skip assets, the CLI shows the rules and the number of skipped paths. Add your own `.assetsignore`, even an empty one, to replace the defaults. Set `DEBUG=1` to see individual skipped paths.

  Rules such as `/functions`, `/_worker.js`, `/_routes.json`, `/package.json`, and `/tsconfig.json` are relative to the directory you pass. Use a custom `.assetsignore` if those names are intentional static content. If you need server-side code, omit the directory and use a delegated build instead.

- da1c7d9: Scaffold missing TypeScript project files during setup

  When setup generates `cloudflare.config.ts` for an existing project, it also creates a missing `package.json` or `tsconfig.json` and installs the required tooling. Existing scripts and compiler settings are preserved.

- 6f7814d: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/runtime-types`: `0.1.37` → `0.2.0`
  - `miniflare`: `5.20261129.0-beta` → `5.20261203.0-beta`

## 1.0.0-rc.7

### Minor Changes

- bb6dd45: Add `cf complete <shell> --install`

  Write the shell completion script to cf's config directory so your shell can
  load the file instead of running `cf complete` on every startup, which cost
  roughly 250ms per shell. bash, zsh, and PowerShell get an rc line that skips a
  missing file; fish gets a symlink into its autoloaded completions directory.
  Pressing TAB keeps installed scripts current after cf upgrades.

  ```sh
  cf complete zsh --install
  # then add the printed line to ~/.zshrc, e.g. on Linux
  # (macOS uses ~/Library/Preferences/cloudflare):
  if [ -f ~/.config/cloudflare/completions/cf.zsh ]; then source ~/.config/cloudflare/completions/cf.zsh; fi
  ```

- 56789bc: Update the generated command surface for Cloudflare API schemas revision
  `35fd5e2c98a046bbff7c94be3e6e2bf1abbcd0ff`.
- a2cc5dd: Update the generated command surface for Cloudflare API schemas revision
  `904c543412786c28ed09dc263c6668df8901cf18`.
- c49b21d: Update the generated command surface for Cloudflare API schemas revision
  `9a5e4d44bd74d90fa9e4822142b8eb67e4ba3c70`.
- 4d716b2: Update the generated command surface for Cloudflare API schemas revision
  `abc01d069bea19cb16fafed15f66ffe9a337e617`.
- c4f8a9d: Update the generated command surface for Cloudflare API schemas revision
  `c020280b640697061f994f8fe305d7523e0f17b6`.
- 3d77bb8: Update the generated command surface for Cloudflare API schemas revision
  `df4199d61448de7e296a83e9aee473786980f08e`.
- b5c770a: Update the generated command surface for Cloudflare API schemas revision
  `df5b78801a495a6843e4c104737be9b22d6bdc7f`.

### Patch Changes

- bb6dd45: Print `cf complete <shell>` scripts faster

  The init script does not depend on cf's command catalogue, so skip loading
  it. `eval "$(cf complete zsh)"` in a shell rc now costs roughly a third of
  what it did.

- 90aaf73: Stop project setup when Wrangler migration does not run

  Commands such as `cf deploy`, `cf build`, and `cf dev` no longer fall back to framework setup when a Wrangler config is present but migration is declined, cannot be prompted for, or needs an explicit config path. This prevents static setup from dropping a Worker's entrypoint and bindings. Run `cf migrate` explicitly before trying again, or use `cf migrate <path>` if multiple Wrangler configs are present. You can also continue using Wrangler.

- b0d81a4: Explain how to migrate legacy Pages Functions when `cf deploy` detects them in CI or a non-interactive run, instead of falling back to a generic missing dev server error.
- 43bedb4: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.13.4` → `0.13.5`
  - `@cloudflare/build-output-utils`: `1.0.0-rc.4` → `1.0.0-rc.5`
  - `@cloudflare/cli-shared-helpers`: `0.3.13` → `0.3.14`
  - `@cloudflare/codemods`: `0.9.1` → `0.10.0`
  - `@cloudflare/config`: `1.0.0-rc.4` → `1.0.0-rc.5`
  - `@cloudflare/containers-shared`: `0.27.2` → `0.28.0`
  - `@cloudflare/deploy-helpers`: `0.30.0` → `0.31.0`
  - `@cloudflare/runtime-types`: `0.1.34` → `0.1.35`
  - `@cloudflare/workers-auth`: `0.18.8` → `0.19.0`
  - `@cloudflare/workers-utils`: `0.57.0` → `0.58.0`
  - `miniflare`: `5.20261123.1-beta` → `5.20261127.0-beta`

- bc1347e: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.13.5` → `0.14.0`
  - `@cloudflare/build-output-utils`: `1.0.0-rc.5` → `1.0.0-rc.6`
  - `@cloudflare/cli-shared-helpers`: `0.3.14` → `0.4.0`
  - `@cloudflare/codemods`: `0.10.0` → `0.11.0`
  - `@cloudflare/containers-shared`: `0.28.0` → `0.28.1`
  - `@cloudflare/deploy-helpers`: `0.31.0` → `0.32.0`
  - `@cloudflare/runtime-types`: `0.1.35` → `0.1.36`
  - `@cloudflare/workers-auth`: `0.19.0` → `0.19.1`
  - `@cloudflare/workers-utils`: `0.58.0` → `0.59.0`
  - `miniflare`: `5.20261127.0-beta` → `5.20261127.1-beta`

- 74fcc87: Support global Vite+ installs in `cf update`

  `cf update` now recognises a cf installed with `vp add -g cf` and updates it with Vite+, including installs pinned to a specific version.

## 1.0.0-rc.6

### Minor Changes

- 7cbe76a: Reject a `CLOUDFLARE_ACCOUNT_ID` that differs from the Build Output's account

  `cf deploy`, `cf workers versions create`, `cf workers triggers deploy`, and `cf previews deploy` now fail before making any API requests, including with `--dry-run`, when `CLOUDFLARE_ACCOUNT_ID` is set to a different account from the `accountId` recorded in the Build Output. Previously the recorded account was used and `CLOUDFLARE_ACCOUNT_ID` was silently ignored, so a deploy could go to a different account from the one the environment named.

  This is a breaking change for projects that set both to different values. The error says where `CLOUDFLARE_ACCOUNT_ID` came from, such as `.env.staging`, and how to resolve it: remove `CLOUDFLARE_ACCOUNT_ID` or set it to the recorded account to deploy there, or change or remove `accountId` and rebuild.

  A `CLOUDFLARE_COMPLIANCE_REGION` that differs from the recorded `complianceRegion` was already rejected. Its error now uses the same `cloudflare.config.ts` names and also says where the value came from. An invalid `CLOUDFLARE_COMPLIANCE_REGION` now gets the same error as other commands, and that error now names the dotenv file the value came from.

- e27d3e6: Add D1 Insights index recommendations and settings commands

  Use `cf d1 insights recommendations` to retrieve index recommendations and
  `cf d1 insights settings get` or `cf d1 insights settings update` to view or
  change the account's AI setting. Use `cf d1 list --fields` to select returned
  database fields, including the opt-in `recommendation_count` field.

- e27d3e6: Add multi-feed filters to Cloudforce One Threat Signals

  Repeat `--feed-id` on `cf cloudforce-one threat-signals articles list` or
  `cf cloudforce-one threat-signals search` to match multiple feeds. Use
  `--feed-category-id` on `articles list` to filter by feed category ID.

- 4472d3f: Update the generated command surface for Cloudflare API schemas revision
  `0b6f5865a28c7bb408f8468a173cec59c411345a`.
- e27d3e6: Remove `cf zero-trust risk-scoring` commands no longer in the API schema

  Breaking change: under `cf zero-trust risk-scoring`, the `get`, `reset`,
  `behaviours get`, `behaviours update`, and `summary get` commands are no longer
  available. Update scripts that call them before upgrading. Commands under
  `cf zero-trust risk-scoring integrations` remain available.

- 6de4261: Update the generated command surface for Cloudflare API schemas revision
  `3359e90fa19e8e250ab5a402b0f9dbe65bbe82a3`.

  Breaking: Replace `cf organizations members batch create <organization-id>`
  with `cf organizations members bulk-create --organization-id <organization-id>`.
  Update scripts to pass the ID as a required flag instead of a positional
  argument. The old command has no compatibility alias.

  Use `cf o11y destinations get <slug>` to fetch a Workers Observability
  Telemetry Destination by its slug.

### Patch Changes

- d4c61ea: Load `.env` files for the Build Output's mode when `--mode` is omitted

  `cf deploy`, `cf workers versions create`, `cf workers triggers deploy`, and `cf previews deploy` now load `.env.<mode>` and `.env.<mode>.local` for the mode recorded in the Build Output when `--mode` is not passed. Previously they read only `.env` and `.env.local`, so deploying a staging build without repeating `--mode staging` could use the account and API token from `.env` instead of `.env.staging`.

  Vite records its default `production` mode when a build runs without `--mode`, so these commands now also load `.env.production` for such builds, matching the files the build itself used. An explicit `--mode` must still match the recorded mode.

## 1.0.0-rc.5

### Minor Changes

- 4b70646: Generate commands from the Cloudflare API schemas repository

  The generated command surface now comes from `openapi.json` in
  cloudflare/api-schemas, pinned to revision
  `3caa09607da12e7b79d55b704a20e2cf4ad8af53`. `cf stream webhooks update`
  accepts `--notification-url`, and `cf url-scanner scans create` reflects the
  current set of supported scan countries.

- aa0a99c: Detect Google Antigravity as an AI coding agent.

  Recognize commands run by Antigravity agents in both the IDE and the `agy` CLI through the `ANTIGRAVITY_AGENT` and `ANTIGRAVITY_CONVERSATION_ID` environment markers.
  Capture the agent session ID from `ANTIGRAVITY_CONVERSATION_ID`.

- 5108951: Detect GitHub Copilot CLI, Kiro, Junie, Goose, and Cline as AI coding agents.

  Recognize commands run by these agents through the environment markers each one sets for its shell commands, and capture the agent session ID where the harness provides one.

- b0a8d07: Treat any `AI_AGENT` value as an AI coding agent.

  When `AI_AGENT` names an agent that `cf` has no detector for, `cf` now treats the run as agentic and records the agent as `unknown`, along with the name it gives. Claude Code is also recognised from its `AI_AGENT` value, and its version is recorded in telemetry.

- 5c22d4c: Update the generated command surface for Cloudflare API schemas revision
  `2b5897fc2d555d6d7da7fa6a2d99290840d9fdef`.
- 654e83f: Update the generated command surface for Cloudflare API schemas revision
  `2f687dad103baa5342ddd1532a2463c5f268f37d`.
- addbeb2: Update the generated beta CWS commands for Cloudflare API schemas revision
  `5aec9e4e3a074fa419d2fe1b7c0894e513c29a3e`.

  **Breaking:** `cf zero-trust cws tenant-structures nodes batch <structure-id>`
  is now `cf zero-trust cws tenant-structures nodes bulk-apply --structure-id <structure-id>`.
  There is no compatibility alias; update scripts to use the new command name and flag.

  **Breaking:** `cf zero-trust cws policies delete <policy-id>` no longer removes
  policy-set memberships. Detach the policy from every policy set before deleting it.
  Likewise, detach a policy set from every deployment before running
  `cf zero-trust cws policy-sets delete <policy-set-id>`.

- 4bb05f0: Update the generated command surface for Cloudflare API schemas revision
  `997ede33e123e947bb3360019fe15f68ca40575a`.
- c1bfbba: Update the generated command surface for Cloudflare API schemas revision
  `e644d40187303e434fdf387df24db64f529db6e3`.

### Patch Changes

- 39dd31e: Show the actual CLI flag names when validating required fields in renamed optional objects.
- c84ec6d: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/deploy-helpers`: `0.29.1` → `0.30.0`
  - `@cloudflare/runtime-types`: `0.1.33` → `0.1.34`
  - `@cloudflare/workers-auth`: `0.18.7` → `0.18.8`
  - `miniflare`: `5.20261123.0-beta` → `5.20261123.1-beta`

- b184b92: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.13.3` → `0.13.4`
  - `@cloudflare/build-output-utils`: `1.0.0-rc.3` → `1.0.0-rc.4`
  - `@cloudflare/cli-shared-helpers`: `0.3.12` → `0.3.13`
  - `@cloudflare/codemods`: `0.9.0` → `0.9.1`
  - `@cloudflare/config`: `1.0.0-rc.3` → `1.0.0-rc.4`
  - `@cloudflare/containers-shared`: `0.27.1` → `0.27.2`
  - `@cloudflare/deploy-helpers`: `0.29.0` → `0.29.1`
  - `@cloudflare/runtime-types`: `0.1.32` → `0.1.33`
  - `@cloudflare/workers-auth`: `0.18.6` → `0.18.7`
  - `@cloudflare/workers-utils`: `0.56.0` → `0.57.0`
  - `miniflare`: `5.20261119.0-beta` → `5.20261123.0-beta`

## 1.0.0-rc.4

### Minor Changes

- 0848e17: Offer to delete a Worker's Container applications with `cf workers delete`

  The command finds applications owned by the Worker before deleting it. It offers to delete them interactively and warns when it leaves them behind. To opt in without a prompt, run `cf workers delete <worker> --delete-containers --force`. `--force` alone still only skips confirmation. Application deletion is asynchronous, so instances may take a while to shut down.

### Patch Changes

- 30bfe56: Name invalid OAuth scopes and re-authenticate when changing scopes

  Name the specific invalid OAuth scopes when scope validation fails during `cf auth login`.
  When an explicit scope list differs from the existing login's scopes, start a new login flow
  with the requested scopes without requiring `--force`, including when requesting fewer scopes.

- b4c28e8: Update the generated command surface for `@cloudflare/forge`
  `0.3.0`.

## 1.0.0-rc.3

### Minor Changes

- 5f7ebcf: Add `cf update` to update the current cf installation with its package manager.

  Update a project dependency or a global installation, choose a release tag or version, and preview the package manager command with `--dry-run`.

- 29442c5: Add `--secrets-file` to `cf previews deploy`

  Use `cf previews deploy --secrets-file .env.preview` to upload secrets with a Preview deployment, in the same JSON or `.env` format that `cf deploy --secrets-file` accepts. Previously, Preview secrets could only be set in the Cloudflare dashboard or with Wrangler.

- 1288332: Update the generated command surface for Forge OpenAPI release
  `1c2a2f19ace2d4c55bfb77ebb17c408a004c40d0`.

  **Breaking:** `cf user load-balancers pools edit pools pool <pool-id>` is now
  `cf user load-balancers pools edit <pool-id>`, and
  `cf user load-balancers pools edit pools pools` is now
  `cf user load-balancers pools bulk-edit`.

- 34c393f: Update the generated command surface for Forge OpenAPI release
  `2b2a4d864560ba802f264202316ec9eaf8595dd6`.
- 1dbe7e9: Update the generated command surface for Forge OpenAPI release
  `4a9d37b27a68d4c7bc23d71600b0b29b61f6c0fd`.

  **Breaking:** Several commands are renamed, and some take their identifiers
  as flags instead of positional arguments. There are no compatibility aliases;
  update scripts to use the new names and inputs:

  - `cf vectorize insert`, `upsert`, and `query` are now
    `cf vectorize vectors insert`, `upsert`, and `query`.
  - `cf vectorize get-by-ids`, `delete-by-ids`, and `list-vectors` are now
    `cf vectorize vectors bulk-get`, `bulk-delete`, and `list`. These take the
    index as `--index-name` instead of a positional argument.
  - `cf vectorize metadata-index` is now `cf vectorize metadata-indexes`.
  - `cf dns settings account views` is now `cf dns views`.
  - `cf cloudforce-one requests get-request-list`, `get-request-read`,
    `post-request-create`, and `put-request-update` are now `list`, `get`,
    `create`, and `update`. The renamed `list` command takes the project type
    as `--project-type` instead of a positional argument.
  - `cf addressing address-maps accounts update` is now `create`. The `ips`
    and `zones` subgroups rename `update` to `create`, `update-bulk` to
    `bulk-create`, and `delete-bulk` to `bulk-delete`. The renamed bulk
    commands take the Address Map ID as `--address-map-id` instead of a
    positional argument.
  - `cf cache origin-cloud-regions bulk update` and `bulk delete` are now
    `cf cache origin-cloud-regions bulk-replace` and `bulk-delete`.
  - `cf intel indicator-feeds permissions create` and `delete` are now
    `grant` and `revoke`.
  - `cf resource-sharing recipients update` and
    `cf resource-sharing excluded-recipients update` are now `replace`.
  - `cf waiting-rooms rules get` is now `cf waiting-rooms rules list`, which
    takes the waiting room ID as `--waiting-room-id` instead of a positional
    argument.

  **Breaking:** Some existing commands change their flags:

  - `cf workers deployments create` renames `--code-update-strategy-mode` and
    `--code-update-strategy-max-delay` to `--durable-objects-code-update-mode`
    and `--durable-objects-code-update-max-delay`.
  - `cf turnstile widgets update` no longer accepts `--region`.
  - `cf turnstile widgets create` no longer accepts the list flags `--page`,
    `--per-page`, `--order`, `--direction`, and `--filter`.

  `cf o11y telemetry live-tail` and `cf o11y telemetry heartbeat` are removed;
  use `cf observability tail` to stream live events.

  New commands include `cf ai-gateway model-aliases`, `cf feedback`,
  `cf pay-per-use agreements`, and `cf pay-per-use enabled-publishers list`.
  `cf queues subscriptions list` accepts an optional `--queue-id` filter.

- edd1c14: Update the generated command surface for Forge OpenAPI release
  `5162716769ddc087f36d6661a879e2082c88ee44`.

  **Breaking:** Update scripts that use these renamed commands; there are no compatibility aliases:

  - `cf realtime kit apps update`, `cf realtime kit meetings update`, `cf realtime kit meetings participants update`, `cf realtime kit presets update`, and `cf realtime kit webhooks update` now use `edit` instead of `update`.
  - `cf network subnets initial-resolved-ip edit` is now `cf network subnets initial-resolved-ip replace`.
  - `cf dns dnssec list zsks` is now `cf dns dnssec zsks list`.

  `cf realtime kit meetings active kick` and `mute` no longer accept `--custom-participant-ids`. Use `--participant-ids` with participant IDs instead; it is now required when using individual flags.

### Patch Changes

- eba97c3: Allow `null` for JSON object-array flags when the API schema permits it. For example, `cf mcp servers update <id> --updated-tools null` resets the tool overrides to absent rather than setting an empty list.
- 505ecaf: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.13.1` → `0.13.2`
  - `@cloudflare/build-output-utils`: `1.0.0-rc.1` → `1.0.0-rc.2`
  - `@cloudflare/cli-shared-helpers`: `0.3.10` → `0.3.11`
  - `@cloudflare/codemods`: `0.8.1` → `0.8.2`
  - `@cloudflare/config`: `1.0.0-rc.1` → `1.0.0-rc.2`
  - `@cloudflare/containers-shared`: `0.26.3` → `0.27.0`
  - `@cloudflare/deploy-helpers`: `0.27.2` → `0.28.0`
  - `@cloudflare/runtime-types`: `0.1.30` → `0.1.31`
  - `@cloudflare/workers-auth`: `0.18.4` → `0.18.5`
  - `@cloudflare/workers-utils`: `0.54.2` → `0.55.0`
  - `miniflare`: `5.20261117.0-beta` → `5.20261118.0-beta`

- 974dfbb: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.13.2` → `0.13.3`
  - `@cloudflare/build-output-utils`: `1.0.0-rc.2` → `1.0.0-rc.3`
  - `@cloudflare/cli-shared-helpers`: `0.3.11` → `0.3.12`
  - `@cloudflare/codemods`: `0.8.2` → `0.9.0`
  - `@cloudflare/config`: `1.0.0-rc.2` → `1.0.0-rc.3`
  - `@cloudflare/containers-shared`: `0.27.0` → `0.27.1`
  - `@cloudflare/deploy-helpers`: `0.28.0` → `0.29.0`
  - `@cloudflare/runtime-types`: `0.1.31` → `0.1.32`
  - `@cloudflare/workers-auth`: `0.18.5` → `0.18.6`
  - `@cloudflare/workers-utils`: `0.55.0` → `0.56.0`
  - `miniflare`: `5.20261118.0-beta` → `5.20261119.0-beta`

- c126d2e: Retain Container images for repeated Build Output uploads

  Keep local image tags referenced by saved Build Output after successful deploys
  and Worker version uploads. Reusing that output with `--prebuilt` now succeeds
  for both standard Containers and Durable Object-managed Containers.

## 1.0.0-rc.2

### Minor Changes

- abdeb11: Update the generated command surface for Forge OpenAPI release
  `177948ebb88abee3f73ef695ae2ddadb1d13079b`.
- 8752121: Update the generated command surface for Forge OpenAPI release
  `25d3d64b6ab8b024a15ea087f4f64dff266559ff`.
- c27b49c: Update the generated command surface for Forge OpenAPI release
  `2cd0db79834aae45e3eb23a499a20e159ae10155`.
- 1419584: Update the generated command surface for Forge OpenAPI release
  `3c62cf9a295ce5a87736a7bc202e3184d6fd0d29`.

  **Breaking change:** `cf hyperdrive update` is now `cf hyperdrive edit`.
  Update scripts to use `cf hyperdrive edit <hyperdrive-id>` with the same flags.

- 777bb28: Update the generated command surface for Forge OpenAPI release
  `47f30fe3d687230ce60145cea2f8a3e2284a766f`.

  **Breaking:** `cf dns records batch` is now `cf dns records bulk-apply`.
  There is no compatibility alias; update scripts to use the new command name.

  `cf dns records export` now supports filters such as `--name`, `--type`,
  and `--proxied`.

- aa1d296: Use `worker.name` from `cloudflare.config.ts` when `--worker` is omitted

  The API-backed `cf workers` commands (`secrets`, `versions`, `deployments`, `get` and `delete`) now fall back to the project's `worker.name`, evaluated with the current `--mode`, when `--worker` is not passed. The name's source is printed on stderr unless `--quiet` is set; destructive confirmations still name the resolved Worker. Config load and validation errors are reported when the fallback is needed. Passing `--worker` works as before.

### Patch Changes

- a3eb61e: Accurately report missing auth profiles

  When commands resolve or are given a non-existent auth profile, report that the specified profile
  was not found and list available profiles instead of emitting a misleading "No authentication token found" error.

- a36fa5f: Apply large local D1 migrations as a batch of SQL statements

  Use Wrangler's shared SQL splitter so `cf d1 migrations apply <database-id> --local` can apply migration files larger than SQLite's per-statement SQL length limit when their individual statements fit. Keep each migration and its bookkeeping insert in one atomic batch, preserving rollback on failure.

- 79ecb72: Resolve required input before showing dry-run previews

  Read piped secret values and prompt for missing required fields during dry runs, just as during execution. Reject missing required body input instead of showing an incomplete successful preview, while continuing to redact secrets and skip authentication and API requests.

  On normal runs, authenticate before prompting for required fields or consuming their piped values.

- 2eb4b0e: Preserve body account fields independently of path account context

  Restore the required `--excluded-account-id` flag for `cf resource-sharing excluded-recipients create`. Keep the owning account in the URL and send the excluded account as the JSON `account_id`, including in dry-run previews. Honor schema names for body account fields independently of their path names.

  Also restore `--account-id-body` on `cf cloudforce-one threat-intel datasets access groups members create`, `cf cloudforce-one threat-intel events create`, and `cf intel indicator-feeds providers create`. The Intel provider command requires this field: pass `--account-id-body` or include `account_id` in `--body`.

- bdff477: Preserve every distinct variant description in generated flag help

  Show alternative descriptions when object union variants share a flag, including
  non-enum fields and nested objects. Group identical descriptions and label enum
  alternatives with their values so variant-specific constraints remain clear in
  help and command metadata. Normalize surrounding whitespace before comparing and
  rendering variant descriptions.

- f88b435: Bump the `@cloudflare/forge` pin to build
  `f6720c19250f90fe5b395ef2c38d488aaba31641` (Forge 0.2.0, which moved SDK
  generation under a `generate` subcommand) and invoke the CLI via
  `forge generate` so `pnpm generate` keeps working.

## 1.0.0-rc.1

### Minor Changes

- 749a8b3: Rank the right command first for common `cf cli search` queries

  Generated commands can now carry search keywords, kept next to the search command because their metadata has no sidecar. Keywords cover the phrasings agents use most for Worker secrets (including Wrangler's `secret put` wording), listing Worker scripts, reading Worker settings, listing accounts and D1 databases, creating a D1 database, reading the Zero Trust organization and querying Workers Logs. `cf deploy` and `cf workers versions create` gain a "secrets file" keyword.

- 5c2f6cc: Add observability live tail

  Stream live observability events with `cf observability tail`. Select `--all` for all observability events, `--worker` for a Worker, or `--zone` for zone events. Use `--filters` alone or with `--worker` or `--zone` to apply JSON filters, inline or from `@filters.json`.

- 3508d43: Update the generated command surface for Forge OpenAPI release
  `295135ad50f7498c831e9229d5a63170cccd92f7`.

  Breaking change: the following commands have been renamed without compatibility
  aliases. Update scripts to use the replacements:

  - `cf email-routing addresses update` → `cf email-routing addresses edit`
  - `cf email-routing settings update` → `cf email-routing settings edit`
  - `cf email-routing settings apply` → `cf email-routing settings replace`
  - `cf cloudforce-one rules email update-pending-approval` → `cf cloudforce-one rules email approvals replace`

- 29e7883: Update the generated command surface for Forge OpenAPI release
  `7c83928ea79d7acfe846a39b6f395868f8fbbd05`.
- d8f02a9: Update the generated command surface for Forge OpenAPI release
  `d4d9f31102dedfa2249f5a9e8ead7e41f5daa83b`.

  This prerelease includes breaking command renames without aliases. Update scripts
  from `cf workers secrets bulk` to `cf workers secrets bulk-edit` and from
  `cf workers-for-platforms dispatch-namespaces scripts secrets bulk` to
  `cf workers-for-platforms dispatch-namespaces scripts secrets bulk-edit`. The
  `cf email-security` subgroups `allow-policies`, `block-senders`, `content-policies`,
  `domains`, `trusted-domains`, and `url-ignore-patterns` rename `batch` to
  `bulk-apply`.

  Add `--multiprovider-enabled` to `cf ai-gateway gateways create` and `update`.
  Add `--forward-client-ip-headers` to `cf google-tag-gateway config update` and
  make `--hide-original-ip` optional and deprecated; it no longer affects traffic.

### Patch Changes

- 5c2f6cc: Refresh expired OAuth credentials during commands

  Keep long-running commands such as `cf observability tail` authenticated when their OAuth access token expires.

- aadb529: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.13.0` → `0.13.1`
  - `@cloudflare/build-output-utils`: `1.0.0-rc.0` → `1.0.0-rc.1`
  - `@cloudflare/cli-shared-helpers`: `0.3.9` → `0.3.10`
  - `@cloudflare/codemods`: `0.8.0` → `0.8.1`
  - `@cloudflare/config`: `1.0.0-rc.0` → `1.0.0-rc.1`
  - `@cloudflare/containers-shared`: `0.26.2` → `0.26.3`
  - `@cloudflare/deploy-helpers`: `0.27.1` → `0.27.2`
  - `@cloudflare/runtime-types`: `0.1.29` → `0.1.30`
  - `@cloudflare/workers-auth`: `0.18.3` → `0.18.4`
  - `@cloudflare/workers-utils`: `0.54.1` → `0.54.2`
  - `miniflare`: `5.20261116.0-beta` → `5.20261117.0-beta`

## 1.0.0-rc.0

### Minor Changes

- ae6785d: Release the first cf 1.0 release candidate.

  Publish 1.0.0-rc.0 and update the installation and publishing guidance
  for the release candidate channel.

- 3dc692a: Default OAuth login to OS keyring storage when available

  `cf auth login` now verifies the OS keyring backend and enables encrypted
  credential storage by default when no storage preference or environment override
  is set. Existing plaintext credentials migrate through the shared auth layer.
  When the backend is unavailable, login keeps plaintext storage with a one-time
  warning and retries the keyring on a later login. Saved preferences,
  `--use-keyring` / `--no-use-keyring`, and `CLOUDFLARE_AUTH_USE_KEYRING` retain
  their existing behavior. This changes the default storage behavior during the
  1.0 beta.

- 572d2c5: Run the project's own Vite or Vite+ commands

  `cf dev`, `cf build` and `cf deploy` now run the project's installed `vite` or `vp` (Vite+) instead of the internal `cf-vite` executable from `@cloudflare/vite-plugin` when autoconfig identifies it as a Vite project. If you were running `cf dev -- --local`, set `remoteBindings: false` in `cloudflare()` to turn off remote bindings.

  Stopping cf now also stops tools that launchers such as `vp` start, and on macOS and Linux a second Ctrl+C force-stops the command.

- 882171d: Skip source maps when uploading to a temporary account

  `cf deploy`, `cf workers versions create`, and `cf previews deploy` no longer upload source maps with `--temporary-account`. Source maps can be larger than the code they map, so they push a Worker towards the upload size limit, and their stack traces are rarely needed before the account is claimed. Deploy again after claiming the account to upload them.

- 6847d78: Update the generated command surface for Forge OpenAPI release
  `139a85d54f1e66f0448caacc233c4a03e0e0b154`.
- 9fddf41: Update the generated command surface for Forge OpenAPI release
  `3680a9d2d4f075407dbcd5723d00325930c3eedd`.
- 4a404df: Update the generated command surface for Forge OpenAPI release
  `5a5ffd71ff49586f7852a9b0257e849d7f43f627`.
- 8da8d8a: Update the generated command surface for Forge OpenAPI release
  `8b1a451819bc546d410e41cca71a86bcc2779808`.
- d66c45c: Update the generated command surface for Forge OpenAPI release
  `8d8fce5a1edf15130a46eeaa2b967fab08c049cf`.
- cbe15ec: Initialize Workers with Vite+ checks, formatting, and Workers-runtime tests. Align Vite and Vitest across supported package managers while keeping cf responsible for development, builds, and deployment.

  Use the project-local `vp` executable for Vite+ development and builds. This avoids downloading a separate Vite with npm or failing to find a `vite` executable with pnpm.

- 6df29e1: Support the Cloudflare config 1.0 release candidate and Build Output v1

  cf now reads and writes Build Output under `.cloudflare/output/v1/`. The root
  `config.json` keeps account settings under `settings` and records cf as its
  `producer`. Output in the older v0 format is rejected, so rebuild projects
  before deploying them with this release.

  Container `max_instances` defaults to 20 when the config leaves it unset,
  matching Wrangler.

  `cf dev`, `cf build`, `cf deploy` and `cf previews deploy` now require
  `@cloudflare/vite-plugin` 2.0.0-rc.0 or newer, and `cf init` scaffolds new
  projects with `@cloudflare/vite-plugin@^2.0.0-rc.0`.

  Use the published Workers SDK packages, including Wrangler 4.163.0 or newer
  for the Wrangler delegate to produce compatible Build Output.

### Patch Changes

- 25a7a62: Finish project command shutdown after the launcher exits

  Keep cf alive during graceful signal shutdown until the command's POSIX process
  group exits or the five-second grace period expires, then force remaining
  descendants to stop. Preserve repeated-interrupt escalation so interrupted dev
  servers release their ports even when their launcher exits first.

- a47c63f: Validate enum values in query-array flags

  Preserve choices from inline and referenced array item schemas so invalid
  values are rejected before an API request. Valid single and repeated values
  continue to be passed as arrays, and enum arrays continue to accept
  comma-separated input.

## 1.0.0-beta.32

### Minor Changes

- 57baca7: Require Wrangler 4.161.0 or newer for the `cf-wrangler` delegate

  cf no longer sets the `CLOUDFLARE_CF_AUTH` environment variable for its development servers. Older Wrangler versions read it to choose cf's credentials when they restarted a remote bindings session, for example after you removed the last remote binding during `cf dev`. Wrangler 4.161.0 keeps using cf's credentials without it, so cf now rejects older Wrangler delegates with an upgrade hint.

- 5d73ef2: Update the generated command surface for Forge OpenAPI release
  `e1efbc5cd81998e61b22b2bfbec150054c876e49`.

### Patch Changes

- a4ed6f5: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.12.0` → `0.12.1`
  - `@cloudflare/build-output-utils`: `0.9.13` → `0.9.14`
  - `@cloudflare/cli-shared-helpers`: `0.3.7` → `0.3.8`
  - `@cloudflare/codemods`: `0.7.7` → `0.7.8`
  - `@cloudflare/config`: `0.32.0` → `0.32.1`
  - `@cloudflare/containers-shared`: `0.26.0` → `0.26.1`
  - `@cloudflare/deploy-helpers`: `0.26.4` → `0.27.0`
  - `@cloudflare/runtime-types`: `0.1.27` → `0.1.28`
  - `@cloudflare/workers-auth`: `0.18.1` → `0.18.2`
  - `@cloudflare/workers-utils`: `0.53.1` → `0.54.0`
  - `miniflare`: `5.20261110.2-beta` → `5.20261113.0-beta`

## 1.0.0-beta.31

### Minor Changes

- c7a0976: Show project-relative paths in source-mapped stack traces of deployed Workers

  Bundlers write source map `sources` relative to the map file, so maps in a Build Output bundle referred to paths like `../../../../../../src/index.ts`, and deployed stack traces showed them verbatim. `cf deploy`, `cf workers versions create`, and `cf previews deploy` now rewrite `sources` relative to the project root before uploading, so stack traces show `src/index.ts`, and files outside the project keep their `../` prefix. Source maps on disk are unchanged.

  Breaking change: Wrangler projects now require Wrangler 4.161.0 or newer, which writes Build Output source maps with `sources` relative to each map, as `cf` now expects. `cf dev`, `cf build`, and the commands that build before uploading reject older versions with an upgrade hint.

- f76ebf3: Update the generated command surface for Forge OpenAPI release
  `517dfa10c98d10ea39f6559dd2a10be2aa7108c8`.

### Patch Changes

- 6521749: Deploy to the Worker named by `CLOUDFLARE_CI_OVERRIDE_WORKER_NAME`

  `cf deploy`, `cf previews deploy`, `cf workers versions create`, and
  `cf workers triggers deploy` now deploy the selected Worker under
  `CLOUDFLARE_CI_OVERRIDE_WORKER_NAME` when it is set, matching Wrangler's
  `WRANGLER_CI_OVERRIDE_NAME`. Workers Builds sets it to the connected Worker, so
  production deployments and Previews stay attached to that Worker even when
  `cloudflare.config.ts` uses a different name. cf warns when the names differ
  and reports the override in the output file. Other Workers and binding targets
  are unchanged.

  `cf deploy` and `cf workers versions create` also accept
  `CLOUDFLARE_CI_MATCH_WORKER_TAG`, the equivalent of `WRANGLER_CI_MATCH_TAG`, and
  fail when the deployed Worker's tag differs.

- 09758be: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.11.1` → `0.12.0`
  - `@cloudflare/deploy-helpers`: `0.26.3` → `0.26.4`
  - `@cloudflare/runtime-types`: `0.1.26` → `0.1.27`
  - `miniflare`: `5.20261110.1-beta` → `5.20261110.2-beta`

## 1.0.0-beta.30

### Minor Changes

- ef863e6: Summarize authentication for humans and add `cf whoami`

  Start interactive output for verified credentials with a bold `Authenticated` heading, a bold info-colored email and muted `via OAuth` or `via API Token`, and show a separate activation line only for named profiles. Include accessible account names and IDs in aligned columns without headings or indentation, styling account names like scope product headings. Show grouped OAuth scope counts and a hint to use `--json` for all information. CI, non-interactive runs, and agents continue to receive full JSON; use `--json` or `--no-json` to choose explicitly. JSON adds profile selection information while retaining the existing fields.

  Sanitize control and Unicode formatting characters in human-readable account and identity details while preserving the original values in JSON.

  Add `cf whoami` as a hidden alias for `cf auth whoami`. The interactive default output changes in this beta release; scripts can request JSON explicitly.

- a7f874a: Move streaming tail consumers to `experimental.streamingTailConsumers` in `cloudflare.config.ts`

  This is a breaking change to the experimental config API from `@cloudflare/config` 0.32.0. A `tailConsumers` entry with `streaming: true` is now an invalid config, so commands such as `cf workers types` fail until it is updated. Move each entry that set `streaming: true` to `experimental.streamingTailConsumers`, without the `streaming` field:

  ```ts
  export default defineConfig({
  	worker: {
  		tailConsumers: [{ worker: "tail-worker" }],
  		experimental: {
  			streamingTailConsumers: [{ worker: "streaming-tail-worker" }],
  		},
  	},
  });
  ```

  `cf migrate` now converts Wrangler's `streaming_tail_consumers` to `experimental.streamingTailConsumers`.

- b41c8c2: Update the generated command surface for Forge OpenAPI release
  `ed698981af6372f8885d147b985cbde121ed2fe2`.

### Patch Changes

- 990a9c4: Include the raw-response `--text` flag in command metadata

  Expose the existing optional flag in shell completions and `cf tools` schemas for commands with binary responses. Keep its type, description, and default aligned with the generated command builder.

- ef863e6: Report scopes and expiry for the active whoami credentials

  Omit stored OAuth scopes and expiry when an environment API token supplies the active credentials. Read OAuth metadata after refreshing the token so whoami reports the current grant.

- 642ab1f: Include multipart form-field flags in command metadata

  Shell completions and `cf tools` schemas now list the flags for multipart form fields, such as `--metadata` on `cf kv keys put` and `--branch` on `cf pages deployments create`. The commands already accepted these flags.

- a7f874a: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.11.0` → `0.11.1`
  - `@cloudflare/build-output-utils`: `0.9.12` → `0.9.13`
  - `@cloudflare/cli-shared-helpers`: `0.3.6` → `0.3.7`
  - `@cloudflare/codemods`: `0.7.6` → `0.7.7`
  - `@cloudflare/config`: `0.31.1` → `0.32.0`
  - `@cloudflare/containers-shared`: `0.25.0` → `0.26.0`
  - `@cloudflare/deploy-helpers`: `0.26.2` → `0.26.3`
  - `@cloudflare/runtime-types`: `0.1.25` → `0.1.26`
  - `@cloudflare/workers-auth`: `0.18.0` → `0.18.1`
  - `@cloudflare/workers-utils`: `0.53.0` → `0.53.1`
  - `miniflare`: `5.20261110.0-beta` → `5.20261110.1-beta`

## 1.0.0-beta.29

### Minor Changes

- 1d05d66: Stop persisting account selections between invocations

  If the active credentials can access one account, select it automatically. If they can access multiple accounts and neither `cloudflare.config.ts` nor `CLOUDFLARE_ACCOUNT_ID` chooses one, ask again the next time cf starts while reusing the selection within the current invocation.

- 7c1d66e: Use `--worker` consistently across generated `cf workers` commands

  Accept `--worker` for Worker and version operations that previously required
  `--worker-id` or a positional Worker identifier. Keep `--worker-id` and
  `--script-name` as aliases, and retain positional input for `cf workers get`
  and `cf workers delete`.

  Keep the Worker flag alongside the other command options in help.

- d354737: Deploy any prebuilt static asset directory directly with `cf deploy [directory]` and the equivalent Preview deployment and version creation commands.

  The directory form creates assets-only Build Output, reuses optional assets-only Worker configuration, and skips project build delegation. Projects containing a configured Worker entrypoint or Container continue to omit the directory and use the delegated build path.

- 660bd2f: Add custom Cloudflare API headers through `CLOUDFLARE_API_HEADERS`

  Set `CLOUDFLARE_API_HEADERS` to a JSON object such as `{"X-Custom-Header":"value"}` to add headers to Cloudflare API requests. Custom headers override existing unprotected request headers, body and transport headers are protected, and header values outside the diagnostic allowlist remain redacted regardless of log sanitization settings.

- 4fc2294: Add `--force` to `cf deploy` for CI conflict overrides

  Use `cf deploy --force` to upload a Worker when its last deployment came from the script API or its remote configuration conflicts with the local Build Output. Deploys remain strict by default. An aborted upload now points to `cf deploy --force` and exits without a success message.

- 4e4cb09: Store `--local` state in the project's `.cloudflare/state` directory

  `--local` commands now use `.cloudflare/state` next to the nearest `cloudflare.config.ts`, the same directory the Cloudflare Vite plugin uses, so commands like `cf kv keys list --local` see the data your Vite dev server created. Outside a project, pass `--persist-to <dir>` to choose where local state is stored.

  `--local` no longer reads the previous global default. To keep using that state, pass `--persist-to` with the `state` directory under cf's config directory (for example `~/.config/cloudflare/state` on Linux or `~/Library/Preferences/cloudflare/state` on macOS).

- e5105e4: Replace the Preview name positional argument with `--preview-name`

  This is a breaking change during the 1.0 beta: use `cf previews deploy --preview-name feature` instead of `cf previews deploy feature`. Omitting the flag still defaults to the current CI or Git branch; when no branch is available, the error now shows the flag syntax.

- 009a15f: Pass the selected auth profile to development servers

  `cf dev --profile <name>` now sets `CLOUDFLARE_AUTH_PROFILE` for child processes, including framework development commands and the `cf-vite` and `cf-wrangler` delegates. This overrides an inherited profile without passing an unsupported command-line argument.

  Experimental cf delegates now require Wrangler 4.159.0 or newer, or Cloudflare Vite plugin v2 starting at 2.0.0-beta.v.13. Older delegates are rejected even when no profile is specified, so they cannot silently use credentials from another profile. Framework development servers need `@cloudflare/workers-auth` 0.17.0 or newer to use the selected credentials.

- 70082ac: Update the generated command surface for Forge OpenAPI release
  `0f98950b33b0fe5f18e64574cc186c820796d40e`.
- 3785264: Update the generated command surface for Forge OpenAPI release
  `12bf77761d2d2b586854255293d125493d685033`.
- f811aa0: Update the generated command surface for Forge OpenAPI release
  `1bba4ee186a20eceada455707ca28902a644c770`.
- 535514a: Update the generated command surface for Forge OpenAPI release
  `305b054ec4ae4f706ed1270d0d18a45a8c41dd5c`.
- c9820aa: Update the generated command surface for Forge OpenAPI release
  `5ac2398724b4f7e888a22136f87e2098e1c36302`.
- 03d98f2: Update the generated command surface for Forge OpenAPI release
  `5cd842b29c1b114b8e0b2550e281b049168c70e0`.
- 2ab9263: Update the generated command surface for Forge OpenAPI release
  `650bd71c22db3b938a4611bf4cc5afd896b400b7`.
- a49ccc4: Update the generated command surface for Forge OpenAPI release
  `681d29f5e85e306719df10b35716789877ac7273`.
- 54749e6: Update the generated command surface for Forge OpenAPI release
  `756f9aff74f1e99065fffe66b66402c07723578d`.
- ed6ede0: Update the generated command surface for Forge OpenAPI release
  `80f6db555998a4c823486cd330c4aed0bfc0f758`.
- 31c2752: Update the generated command surface for Forge OpenAPI release
  `8340c3b1a7398334c201a86a5bf679aae28b715e`.
- 23a346e: Update the generated command surface for Forge OpenAPI release
  `93e5a0d5d5550d0b849622f86c949bd3f606241f`.

### Patch Changes

- ae3ef2f: Write `application/protobuf` API responses as binary output

  Responses declared as `application/protobuf` (the standard protobuf media type) are now treated as binary, like `application/vnd.google.protobuf`, so `cf workers versions profile` keeps writing raw pprof bytes when the API spec adopts the standard type.

- 04aa606: Run detected framework commands using locally installed executables.

  Resolve framework executables from the application and ancestor node_modules directories, including hoisted workspace dependencies. Keep generic delegated commands, package installation behavior, and the dev server's inherited terminal streams unchanged.

- 524fd1c: Read every numbered page during deployment resource lookups

  Fix `cf previews deploy` failing to find a Container's Durable Object namespace
  when it appears after the first 1000 namespaces. Deployment helpers now follow
  page-number pagination, including for Queue provisioning lookups.

- 0a3ae03: Forward arguments to detected development servers

  Pass development-server arguments through `cf dev` when a framework command is
  detected, so Vite projects can use `--port` and `--host`. Preserve arguments after
  `--` and preserve argument boundaries, including paths containing spaces and
  numeric-looking values. Clarify that the selected development server still
  validates which arguments it supports.

- ee5d0b0: Ignore read-only fields in request validation

  Omit server-provided read-only fields from input flags, prompts, and validation messages, even when shared request/response schemas mark them required. Ignore supplied read-only values during local validation while preserving checks for writable fields.

  Preserve read-only annotations for nested properties and array or tuple items split across sibling `allOf` clauses without applying annotations from unrelated parent fields or tuple positions. Merge read-only annotations for duplicated intersection fields by wire name and retain both schemas of duplicated object fields so generated flags, requirements, and request constants omit response-only fields regardless of member order.

  Omit read-only multipart fields from form flags and required-body checks, and select a writable field for file uploads.

- b0703f6: Show shallow JSON shapes in structured parameter descriptions

  Include wire field names, value types, enum choices, and optional keys in command help and `cf schema` for JSON array and map flags. Abbreviate nested objects with `{...}` and omitted fields or choices with `...more`, simplify redundant alternatives, and show nullable values only where the flag parser accepts them. Omit read-only response fields from the sketches.

- 382b6fb: Preserve body positionals when using `--body`

  Merge positional values into JSON request bodies while keeping required
  positionals mandatory. Reject conflicting values before sending a request or
  showing a dry run.

- 71918a0: Update the generated command surface for `@cloudflare/forge` build
  `0d1877431691b07cbe3b042a4b64cb0bd8e81c03`.
- 4d8895f: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.9.3` → `0.10.0`
  - `@cloudflare/build-output-utils`: `0.9.10` → `0.9.11`
  - `@cloudflare/cli-shared-helpers`: `0.3.4` → `0.3.5`
  - `@cloudflare/codemods`: `0.7.4` → `0.7.5`
  - `@cloudflare/config`: `0.30.2` → `0.31.0`
  - `@cloudflare/containers-shared`: `0.23.9` → `0.24.0`
  - `@cloudflare/deploy-helpers`: `0.26.0` → `0.26.1`
  - `@cloudflare/runtime-types`: `0.1.23` → `0.1.24`
  - `@cloudflare/workers-utils`: `0.52.0` → `0.52.1`
  - `miniflare`: `5.20261104.0-beta` → `5.20261109.0-beta`

- 04aa606: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.10.0` → `0.11.0`
  - `@cloudflare/codemods`: `0.7.5` → `0.7.6`
  - `@cloudflare/runtime-types`: `0.1.24` → `0.1.25`

- 8605a4b: Redact header values outside a safe diagnostic allowlist, regardless of log sanitization settings.

  Strip `X-Auth-Key` alongside `Authorization` when forwarding requests to local services.

- fed10c4: Exit cleanly after Ctrl+C when a framework command runs through npm on Windows

  `cf dev`, `cf build`, and `cf init` now start `npm` and `npx` commands through
  npm's CLI script instead of the `npm.cmd` and `npx.cmd` launchers. Those
  launchers keep a batch file running, so pressing Ctrl+C left cf waiting at
  cmd's "Terminate batch job (Y/N)?" prompt after the dev server had stopped.

## 1.0.0-beta.28

### Minor Changes

- ab9613a: Update the generated command surface for Forge OpenAPI release
  `57b5196b0cb64ae395bebc71f9a933eeda99bf64`.
- 7ef1a2e: Validate array body limits instead of batching requests

  Reject JSON array bodies that exceed the API schema's `maxItems`, including inline
  input, files, and dry runs. Remove automatic request batching for every HTTP method
  so array limits cannot silently change an operation's meaning or lose results.

### Patch Changes

- 775a37f: Include destructive confirmation flags in command metadata

  Expose `--force` and its `-f` alias in shell completions and other metadata consumers for generated DELETE commands and operations that require confirmation.

- b5c5756: Correct action labels for commands that require confirmation

  Show Updating/Updated for confirmed PUT and PATCH operations and neutral
  Processing/Done labels for confirmed POST actions. Keep their operation-specific
  warnings and `--force` behavior, and reject missing required `--body` input before
  asking for confirmation.

- a0eed39: Upload binary multipart arrays as file parts

  Fix `cf ai to-markdown --file path` to upload under the API's `files` field.
  Accept multiple files with `--files @first.html @second.pdf` or repeated
  `--files` flags, preserving each file's bytes and filename.

- 7619cbd: Normalize generated option names in command metadata

  Use the command builder's kebab-case normalization for option metadata so
  completions and tools advertise the flags accepted by existing commands.

- 707e9ac: Describe plain-text `--body` correctly in command metadata

  For commands that send `--body` as `text/plain`, command metadata used by
  `cf tools` now gives the same description as `--help` instead of asking for
  raw JSON. This includes media types with parameters such as
  `text/plain;charset=UTF-8`. When no description is provided, both metadata
  and `--help` use plain-text wording.

- 5b21733: Keep CLI usage errors concise

  Exit with an error for unknown top-level and nested command names followed by `--help` or `-h`. Show concise errors and italic hints to the relevant help command. Unknown global flags also list the available global flags.

- f1e1d11: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.9.2` → `0.9.3`
  - `@cloudflare/build-output-utils`: `0.9.9` → `0.9.10`
  - `@cloudflare/cli-shared-helpers`: `0.3.3` → `0.3.4`
  - `@cloudflare/codemods`: `0.7.3` → `0.7.4`
  - `@cloudflare/config`: `0.30.1` → `0.30.2`
  - `@cloudflare/containers-shared`: `0.23.8` → `0.23.9`
  - `@cloudflare/deploy-helpers`: `0.25.0` → `0.26.0`
  - `@cloudflare/runtime-types`: `0.1.22` → `0.1.23`
  - `@cloudflare/workers-auth`: `0.15.6` → `0.16.0`
  - `@cloudflare/workers-utils`: `0.51.1` → `0.52.0`
  - `miniflare`: `5.20261103.0-beta` → `5.20261104.0-beta`

- 3f3a6af: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.9.1` → `0.9.2`
  - `@cloudflare/build-output-utils`: `0.9.8` → `0.9.9`
  - `@cloudflare/cli-shared-helpers`: `0.3.2` → `0.3.3`
  - `@cloudflare/codemods`: `0.7.2` → `0.7.3`
  - `@cloudflare/config`: `0.30.0` → `0.30.1`
  - `@cloudflare/containers-shared`: `0.23.7` → `0.23.8`
  - `@cloudflare/deploy-helpers`: `0.24.5` → `0.25.0`
  - `@cloudflare/runtime-types`: `0.1.21` → `0.1.22`
  - `@cloudflare/workers-auth`: `0.15.5` → `0.15.6`
  - `@cloudflare/workers-utils`: `0.51.0` → `0.51.1`
  - `miniflare`: `5.20261102.0-beta` → `5.20261103.0-beta`

- 5953756: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.9.0` → `0.9.1`
  - `@cloudflare/build-output-utils`: `0.9.7` → `0.9.8`
  - `@cloudflare/cli-shared-helpers`: `0.3.1` → `0.3.2`
  - `@cloudflare/codemods`: `0.7.1` → `0.7.2`
  - `@cloudflare/config`: `0.29.1` → `0.30.0`
  - `@cloudflare/containers-shared`: `0.23.6` → `0.23.7`
  - `@cloudflare/deploy-helpers`: `0.24.4` → `0.24.5`
  - `@cloudflare/runtime-types`: `0.1.20` → `0.1.21`
  - `@cloudflare/workers-auth`: `0.15.4` → `0.15.5`
  - `@cloudflare/workers-utils`: `0.50.2` → `0.51.0`
  - `miniflare`: `5.20261101.0-beta` → `5.20261102.0-beta`

- 12fddf0: Require input for mandatory plain-text request bodies

  Reject commands that omit a required plain-text body before authentication or API requests. Accept either `--body` or `--file`, preserve explicitly supplied empty raw bodies, and mention both input options in upload validation errors. Reject explicitly supplied empty file paths for raw and multipart uploads.

- f3ebc1e: Expose pagination metadata on stderr

  Print the API's `result_info`, including cursors and page counts, on stderr so
  list results can be paged with `--cursor` or the endpoint's page flags. Keep
  stdout payloads unchanged for scripts, preserve metadata for object results
  and passthrough requests, and suppress the notice with `--quiet`.

- 1de7b1b: Validate `--body` before authenticating or confirming

  Commands now parse `--body`, and enforce its item limit, before
  authenticating or showing a confirmation prompt. A malformed body or an
  unreadable `@file` therefore fails straight away, without a login or account
  lookup first and without asking you to confirm a destructive action. On JSON
  endpoints, an empty `--body ""` is now rejected as invalid JSON instead of
  being ignored, and `--dry-run` shows the `--file` path for raw-body uploads.
  Multipart flags still keep `--body` literal, and `--file` still takes
  precedence over `--body`; early validation only parses a body the command
  will send.

- 16cd290: Fix scoped API token validity reporting in `cf auth whoami`

  Check the token verification status so restricted user and account detail
  endpoints do not make an active token appear invalid. Report unknown validity
  when none of the available checks can establish the token's status.

## 1.0.0-beta.27

### Minor Changes

- bbe47a8: Give API fields that collide with cf's own flags distinct names

  Generated commands no longer drop, merge, or shadow API fields whose names match a cf flag. `cf precursor update --detection-mode` sets the previously unreachable `mode`, and `cf o11y telemetry query` and `cf o11y shared-queries create` gain `--preview`.

  One behavior change: on `cf cloudforce-one priority-intelligence profile update`, the organization profile is now `--organization-profile`, and `--profile` selects the auth profile again. An API parameter named `force` can no longer take cf's confirmation `--force`. `cf ai run` and `cf registrar registrations create` accept schema fields named after cf flags as `--input-<name>` (for example `--input-quiet`), and `cf schema` lists the flag behind a path or query parameter when it has one.

- 8129166: Update the generated command surface for Forge OpenAPI release `319dc756af2a642b3122b4db7e3b79ac1fbec7d8`

  Keep `cf auth scopes` working with the OAuth scope catalogue's new IAM group.

- aaa712d: Update the generated command surface for Forge OpenAPI release
  `ec5b5772f5cf7dfb16c49f3527671edfa37bb666`.

### Patch Changes

- cde5fa3: Explain how account-or-zone commands pick their scope

  Commands that serve either an account or a zone, such as `cf rulesets list`
  and `cf load-balancers account list`, now say in `--help` that they run
  against your account unless you pass `--zone`, and that they ignore
  `CLOUDFLARE_ZONE_ID`.

- edc13df: Prepare generated commands to preserve audio API responses

  Recognize `audio/*` responses as binary data in the command generator and its
  operation descriptors, including schemas without `format: binary`. Future commands
  generated for audio endpoints will write the exact bytes to stdout so they can be
  redirected to a file. No commands generated from the currently pinned OpenAPI
  specification declare audio responses, so this change does not alter the behavior
  of any currently shipped command.

- cde5fa3: Reject `--zone` without a value

  An empty `--zone` used to fall back to `CLOUDFLARE_ZONE_ID`, and `--dry-run`
  previewed a `/zones//` path. On commands that serve both an account and a
  zone, it also switched to zone scope. cf now stops with
  `--zone requires a non-empty value.` and, as with `--mode`, rejects a repeated
  `--zone`.

  Commands that forward arguments, such as `cf containers ssh`, used to drop a
  `-z` with no value, so `cf containers ssh <id> ls -z` ran plain `ls`. That now
  stops with the same error. Put forwarded arguments after `--`, as in
  `cf containers ssh <id> -- ls -z`.

- 8e5f074: Keep required HTTP header parameters out of generated JSON request bodies.

  Flags such as `--if-match` are now sent only as headers rather than also being copied into the body under a generated field name.

- 57bca06: Validate nested tagged unions when assembling request bodies from flags.

  Preserve branch-specific required fields, closed-object rules, and available
  array limits, including unions selected by enum values without an explicit
  discriminator. Apply the checks to requests and dry-run previews.
  Preserve the alternatives of enclosing unions and retain explicit `--body`
  input as an escape hatch from these projected checks.

- 3043819: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.8.3` → `0.9.0`
  - `@cloudflare/build-output-utils`: `0.9.6` → `0.9.7`
  - `@cloudflare/cli-shared-helpers`: `0.3.0` → `0.3.1`
  - `@cloudflare/codemods`: `0.7.0` → `0.7.1`
  - `@cloudflare/config`: `0.29.0` → `0.29.1`
  - `@cloudflare/containers-shared`: `0.23.5` → `0.23.6`
  - `@cloudflare/deploy-helpers`: `0.24.3` → `0.24.4`
  - `@cloudflare/runtime-types`: `0.1.19` → `0.1.20`
  - `@cloudflare/workers-auth`: `0.15.3` → `0.15.4`
  - `@cloudflare/workers-utils`: `0.50.1` → `0.50.2`
  - `miniflare`: `5.20261023.3-beta` → `5.20261101.0-beta`

- aa0ee04: Correct generated validation for nested optional request-body objects.

  Required fields are now enforced only when their containing object is supplied. This prevents flags in sibling objects from incorrectly requiring one another and keeps defaults from creating absent optional objects.

  Raw `--body` requests continue to bypass validation for individual body flags.

- 350c808: Preserve alternative-specific requirements in generated body flags

  Keep nested fields with the same name distinct when deriving `oneOf` constraints. Workers VPC service flags now require only the tunnel for the selected host alternative and accept dual-stack IPv4 and IPv6 hosts.

  Reject incompatible flag combinations only when no alternative supports them and the variants declare required fields. Keep all-optional configuration updates compatible with cleanup payloads that combine settings from different alternatives.

## 1.0.0-beta.26

### Minor Changes

- 45e01e0: Rank `cf deploy` first for static site and Pages deploy searches

  `cf cli search` now leaves out commands hidden from help, and hand-written commands can add search keywords or be excluded from results through their metadata. `cf deploy` gains keywords for static sites, Pages projects, and full-stack applications, and its description now says it deploys all three. The advisory `cf pages deploy` command, which only points to `cf deploy`, no longer appears in search results.

- 8f8a0ce: Update the generated command surface for Forge OpenAPI release
  `e2d50301c8e4b04ebc02f6632c3a317d4960819d`.

### Patch Changes

- 0569848: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.8.2` → `0.8.3`
  - `@cloudflare/cli-shared-helpers`: `0.2.10` → `0.3.0`
  - `@cloudflare/containers-shared`: `0.23.4` → `0.23.5`
  - `@cloudflare/deploy-helpers`: `0.24.2` → `0.24.3`
  - `@cloudflare/runtime-types`: `0.1.18` → `0.1.19`
  - `@cloudflare/workers-auth`: `0.15.2` → `0.15.3`
  - `@cloudflare/workers-utils`: `0.50.0` → `0.50.1`
  - `miniflare`: `5.20261023.2-beta` → `5.20261023.3-beta`

## 1.0.0-beta.25

### Minor Changes

- 24e9142: Group OAuth scopes by product

  `cf auth login` now summarizes granted scopes instead of hinting at the full list, and the new `cf auth scopes` command shows them in the product categories of Cloudflare's OAuth scope catalogue, which it caches for a day. Scopes the catalogue does not categorize are listed under Uncategorized. Pass a product name, `--all`, or `--filter <term>` to list the permissions, with non-read access highlighted and non-default scopes marked as custom. `cf auth whoami` is unchanged.

- d11af6b: Update the generated command surface for Forge OpenAPI release
  `c4fbef6545cc3ae3ef7724398dc12e1fecbd9183`.
- b53a8be: Update the generated command surface for Forge OpenAPI release
  `d35bb4402f3864b83e802be14ca7f58eb920528b`.

### Patch Changes

- cc21ffb: Preserve arrays in generated query parameter flags

  Accept multiple values after a query array flag, such as `--ids first second`,
  while retaining support for repeated flags. Parse single values as arrays and
  preserve each operation's repeated-key or comma-separated query serialization.

- 5db5ab3: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.8.1` → `0.8.2`
  - `@cloudflare/build-output-utils`: `0.9.5` → `0.9.6`
  - `@cloudflare/cli-shared-helpers`: `0.2.9` → `0.2.10`
  - `@cloudflare/codemods`: `0.6.1` → `0.7.0`
  - `@cloudflare/config`: `0.28.1` → `0.29.0`
  - `@cloudflare/containers-shared`: `0.23.3` → `0.23.4`
  - `@cloudflare/deploy-helpers`: `0.24.1` → `0.24.2`
  - `@cloudflare/runtime-types`: `0.1.17` → `0.1.18`
  - `@cloudflare/workers-auth`: `0.15.1` → `0.15.2`
  - `@cloudflare/workers-utils`: `0.49.0` → `0.50.0`
  - `miniflare`: `5.20261023.1-beta` → `5.20261023.2-beta`

- 119b2a4: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/deploy-helpers`: `0.24.0` → `0.24.1`
  - `@cloudflare/runtime-types`: `0.1.16` → `0.1.17`

## 1.0.0-beta.24

### Minor Changes

- 014eadd: Delegate development registry resolution to Miniflare

  During the cf beta, stop overriding registry paths for `cf dev` and `--local`.
  Miniflare v5 owns the default `<Cloudflare config directory>/dev-registry/v5`
  and the `CLOUDFLARE_DEV_REGISTRY_PATH` override. cf no longer interprets
  `CLOUDFLARE_REGISTRY_PATH` or translates registry settings for child processes;
  exported environment variables reach the selected project tooling unchanged.

  Wrangler retains its own default registry for compatibility. Set the same
  `CLOUDFLARE_DEV_REGISTRY_PATH` for cf and compatible Wrangler/Vite processes when
  they need to share development resources.

- 6b19d0c: Upload every binary multipart field from a file

  Generated multipart commands now add a flag for each `format: binary`
  form field besides the payload that `--file` fills. For example,
  `cf pages deployments create` accepts `--worker-js`, `--routes-json`,
  `--redirects`, `--worker-bundle`, and
  `--functions-filepath-routing-config-json`, so a Pages Direct Upload can
  include an advanced-mode `_worker.js` with `--worker-js @./_worker.js`.
  These flags accept literal content or `@path/to/file`, matching other body
  flags while preserving uploaded file bytes and filenames. Both forms upload
  as file parts; inline content uses the original form field name as its filename.
  Before this change, `--file` only reached `_headers` and the other files
  could not be sent.

- 16a20a5: Update the generated command surface for Forge OpenAPI release
  `e2b8c60b0222e9df2db7db83fdbf465f099a5189`.
- ab93021: Update the generated command surface for Forge OpenAPI release
  `fd89c869d0cfca05d431fa56fdec63ebe96e7c37`.
- 2f2745f: Update the generated command surface for Forge OpenAPI release
  `fdc1aa8a39e2e515f26c2fc6109d7e93050e811c`.

### Patch Changes

- 2e6c118: Explain dotenv variable expansion in `--secrets-file` help

  Document how dotenv secrets files passed to `cf deploy` and `cf workers versions create` expand `$VAR` and `${VAR}` using process values and earlier file values. Process values override matching file keys, including explicitly empty values. Only keys declared in the secrets file are uploaded.

  Explain how to escape literal dollar signs with a backslash (`PASSWORD=pa\$word`), or use JSON to preserve values exactly. Only use trusted dotenv secrets files, since references can read and upload any process environment value. JSON secrets files and API bulk-secret commands retain their existing behavior.

## 1.0.0-beta.23

### Minor Changes

- dbbdcb3: Update the generated command surface for Forge OpenAPI release
  `a3c32024372cc93b9572dd62cacaeb270e7221a4`.

### Patch Changes

- 255cd26: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.8.0` → `0.8.1`
  - `@cloudflare/build-output-utils`: `0.9.4` → `0.9.5`
  - `@cloudflare/cli-shared-helpers`: `0.2.8` → `0.2.9`
  - `@cloudflare/codemods`: `0.6.0` → `0.6.1`
  - `@cloudflare/config`: `0.28.0` → `0.28.1`
  - `@cloudflare/containers-shared`: `0.23.2` → `0.23.3`
  - `@cloudflare/deploy-helpers`: `0.23.0` → `0.24.0`
  - `@cloudflare/runtime-types`: `0.1.15` → `0.1.16`
  - `@cloudflare/workers-auth`: `0.15.0` → `0.15.1`
  - `@cloudflare/workers-utils`: `0.48.0` → `0.49.0`
  - `miniflare`: `5.20261019.2-beta` → `5.20261023.0-beta`

## 1.0.0-beta.22

### Minor Changes

- a7fa33c: Detect DeepSeek Harness as an AI coding agent.

  Recognize commands run by DeepSeek Harness through its `DSH_SHELL` environment marker.
  Capture the agent session ID when `DSH_SESSION_ID` is available.

- 7993e1d: Update the generated command surface for Forge OpenAPI release
  `67c5887b849fdde3ac07438146fa92a0010e2f53`.
- 5ef0a6d: Update the generated command surface for Forge OpenAPI release
  `708fba786988846438caab6d7540f4f5006a2a5f`.
- f08f693: Update the generated command surface for Forge OpenAPI release
  `cd7e523512a1ee2fb6b5b041daa68661e61c9119`.
- 2c4ec34: Update the generated command surface for Forge OpenAPI release
  `d04a1ddd718bb1c91f79d3220174e5a16ed1cacd`.
- 54b5920: Update the generated command surface for Forge OpenAPI release
  `e2386f5f515cf598f7ebdf682f2eeb60f43d9088`.

### Patch Changes

- a50dd58: Show additional API error messages on stderr

  Include the response envelope's `messages` entries after `errors` when a request fails, so validation details such as missing parameter names are visible. Preserve the full envelope for `success: false` responses returned with a successful HTTP status, and keep successful-response output unchanged.

- a251687: Clarify the banner when using a project's local cf version

  Show `local version` instead of `delegated` when a global cf installation runs
  the version installed in the project. This makes the banner easier to understand
  without knowing how delegation works.

- 947d0c9: Show the shell completions tip at most once, and never in CI

  cf now saves that it has shown the tip before it prints it. If cf cannot write
  its state file, the tip no longer appears on every run. CI runners that attach
  a terminal no longer see the tip.

- b31a9ea: Reject D1 migration names that cannot be stored on Windows

  `cf d1 migrations create` now rejects names containing `:`, `*`, `?`, `"`,
  `<`, `>`, or `|`. On NTFS a `:` wrote the SQL into a hidden alternate data
  stream of an empty file, so the migration was never applied and the next one
  reused its number. The other characters failed with a raw filesystem error.

- 068bde2: Fix `cf deploy` for Python Workers with vendored packages

  Upload Build Output modules under their manifest paths in `cf deploy`,
  `cf workers versions create` and `cf previews deploy` instead of prefixing them
  with `./`. Python Workers use module names as file paths without normalising
  them, and import vendored packages from the `python_modules/` directory. With
  the prefix, the vendored `workers` SDK was not on the import path, so
  `from workers import ...` failed with `No module named 'workers'` (10021).

## 1.0.0-beta.21

### Minor Changes

- dcab54d: Move prompts, progress and workflow messages to stderr

  Breaking change during the beta: prompts, confirmations and the progress
  spinner now render on stderr, so they keep working while stdout is redirected,
  as in `cf kv namespaces create > ns.json`, and a confirmation that used to fail
  there now waits for an answer. Some confirmations in `cf deploy` and
  `cf workers triggers deploy` still ask only when stdout is a terminal, and go
  ahead without asking otherwise. Prompts and the spinner need stdin and stderr
  to be terminals outside CI, so the spinner no longer swallows piped input, and
  Ctrl+C or Esc during the spinner now exits with status 130 instead of 0.
  `cf init`, `cf build`, `cf deploy`, `cf workers versions create` and
  `cf workers triggers deploy` print their messages on stderr too, together
  with the output of the build and install commands cf runs, so scripts that
  read those messages from stdout must read stderr instead. `cf previews deploy`
  no longer prints upload messages into its JSON output, and `cf dev` still
  gives the dev server the whole terminal.

  `--quiet` now also hides notices and the `✓` success line, but never warnings,
  the commands that fix them, or prompts. A declined delete ends with
  `└ Aborted.`, `cf init` prints its next steps below the closed flow so each
  copies on its own, the first-run notices use clack info lines, and the
  dev-server errors use the error frame with each install command on its own
  line.

- c440926: Record the global `cf` version in telemetry when it delegates to a project-pinned `cf`

  When a globally installed `cf` hands a command to the copy a project pins, it
  now passes its own version to that copy, which adds it to telemetry as
  `globalCliVersion`. `cliVersion` remains the version of the `cf` that runs the
  command, and `delegated` still marks delegated runs. Older global installs do
  not pass a version, so the property is omitted for them.

- b50a51a: Record sanitised detail about unrecognised commands in usage telemetry

  When `cf` cannot match the arguments to a command, telemetry now records the
  kind of failure, the recognised part of the command path, whether that part is
  a complete command, and up to three unrecognised words. Only the first word can
  be included as written, and only when it is a `cf` command name in a place
  where a command name was expected; later words and anything else, including
  any extra value after a complete command, are replaced by a category such as
  `<hex>`, `<domain>`, or `<path>`. Unrecognised flags, including short flags such
  as `-x`, are counted, never named.

  Failures inside a group or command keep the `command` value they were reported
  under before. Failures at the top level that were previously dropped – a typo
  with a suggestion, several unknown words, or only flags with no command – are
  now reported as unknown commands.

- c761c0e: Update the generated command surface for Forge OpenAPI release
  `2d3b9ab6825d7087ebe00a4b03c2ff219f08e4b4`.
- af49ab3: Update the generated command surface for Forge OpenAPI release
  `536d02b4bd5629be5333aea4cf1024680abac1ef`.
- 4f7b6b4: Update the generated command surface for Forge OpenAPI release
  `5de500b2959b09d00972516cac5a6c56aec4878a`.
- 9b339a6: Update the generated command surface for Forge OpenAPI release
  `880ff24a8d487f05651f6dc24f482b9845127c7f`.
- 8e51747: Update the generated command surface for Forge OpenAPI release
  `acc1cbed2ca3136244a31aee12f25fc6164566cc`.
- 25ad929: Update the generated command surface for Forge OpenAPI release
  `fdbc7d9b0fdce613501dd81cb37466fbaf0b7cca`.

### Patch Changes

- 09c9303: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.7.11` → `0.8.0`
  - `@cloudflare/build-output-utils`: `0.9.3` → `0.9.4`
  - `@cloudflare/cli-shared-helpers`: `0.2.7` → `0.2.8`
  - `@cloudflare/codemods`: `0.5.1` → `0.6.0`
  - `@cloudflare/config`: `0.27.0` → `0.28.0`
  - `@cloudflare/containers-shared`: `0.23.1` → `0.23.2`
  - `@cloudflare/deploy-helpers`: `0.22.1` → `0.23.0`
  - `@cloudflare/runtime-types`: `0.1.14` → `0.1.15`
  - `@cloudflare/workers-auth`: `0.14.1` → `0.15.0`
  - `@cloudflare/workers-utils`: `0.47.3` → `0.48.0`
  - `miniflare`: `5.20261019.1-beta` → `5.20261019.2-beta`

- d4a5d17: Skip reading the compliance region from the config file when it is set in the environment

  Resolve `CLOUDFLARE_COMPLIANCE_REGION` before project settings, matching the existing account ID priority. Commands with both `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_COMPLIANCE_REGION` no longer evaluate a `cloudflare.config.ts` file solely to establish API context.

## 1.0.0-beta.20

### Minor Changes

- 0050a39: Write hand-written command messages to stderr

  Breaking change during the beta: `cf auth login`, `cf auth logout`, the auth
  profile commands, `cf cli telemetry enable` / `disable` and `cf migrate` now
  print their notices, warnings and success messages on stderr, so redirected or
  piped stdout holds only command output, as with generated commands. The auth
  and telemetry commands use clack's log lines and the `✓` success line, which,
  as with generated commands, appears only when stderr is a terminal. A command
  to run next is printed on its own line so it copies cleanly. `cf auth login`
  with `CLOUDFLARE_API_TOKEN` set now warns once that the token takes
  precedence, and `cf auth logout` no longer reports removing OAuth tokens that
  it keeps while `CLOUDFLARE_API_TOKEN` is set.

- 1dc3664: Require the latest minor releases of supported Node.js majors

  Require Node.js 22.23.0, 24.22.0, or 26.12.0 and allow later releases within
  each major. This is a breaking change during the 1.0 beta: earlier minor
  releases and unlisted Node.js majors are no longer supported.

- 116bcf4: Support temporary accounts with `--temporary-account`

  Create or reuse a short-lived Cloudflare account without signing in. cf prints
  a claim URL; use `--event-code` to redeem an event code during account creation.

  Help, authentication checks, and dry runs never create accounts. `cf auth logout`
  clears cached temporary accounts.

- 38091b1: Update the generated command surface for Forge OpenAPI release
  `59bd82aa6c349b9097e34621bd15c4ddf46d6dd1`.
- be5d271: Update the generated command surface for Forge OpenAPI release
  `939a69bb5ebb7cbe7a03260caf326a1838bfb9d6`.

### Patch Changes

- 02663da: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.7.10` → `0.7.11`
  - `@cloudflare/cli-shared-helpers`: `0.2.6` → `0.2.7`
  - `@cloudflare/containers-shared`: `0.23.0` → `0.23.1`
  - `@cloudflare/deploy-helpers`: `0.22.0` → `0.22.1`
  - `@cloudflare/runtime-types`: `0.1.13` → `0.1.14`
  - `@cloudflare/workers-auth`: `0.14.0` → `0.14.1`
  - `@cloudflare/workers-utils`: `0.47.2` → `0.47.3`
  - `miniflare`: `5.20261019.0-beta` → `5.20261019.1-beta`

## 1.0.0-beta.19

### Minor Changes

- 029b091: Add persisted keyring storage options to `cf auth login`

  Use `--use-keyring` and `--no-use-keyring` to persist the OAuth credential-storage preference. Apply the preference before reading credentials so users can disable an unavailable keyring backend, and expose the option in help, completions, and tools.

- 6fdb573: Update the generated command surface for Forge OpenAPI release
  `15656f084dd7a0ada54f8f659c749a7248254b9f`.
- e290be1: Update the generated command surface for Forge OpenAPI release
  `843eae2fbf4fe774ef9c91021dd34017ac9c970a`.
- b191479: Update the generated command surface for Forge OpenAPI release
  `dfab495170fee6a8af2746ed4d624db8f9fe688a`.
- a602697: Update the generated command surface for Forge OpenAPI release
  `e91e65be9898b6bc400231f36ce77e8e7d5a02ab`.
- c6fdafc: Update the generated command surface for Forge OpenAPI release
  `ec19e9f82e219137a547ca40f48babe71c69e481`.

### Patch Changes

- 30de18f: Fix generated flags for composed scalar request fields.

  Preserve enum fields expressed through `allOf` and expose scalar unions without
  turning numeric or boolean values into strings, including when a field is supplied
  as a positional argument. Report validation operations as
  validating rather than creating resources.

- ac222af: Accept nested object arrays and arrays of arrays as JSON body flags, including `--intent-clauses` and `--query-branches` for priority-intelligence create and update. Require these fields when sibling flags activate their optional parent object.
- 6c67821: Apply body-field argument overrides only to their exact API field path, preventing parent object overrides from changing flattened child flags.
- 526debf: Send header flags on bodyless raw-response commands, including the jurisdiction and conditional headers for `cf r2 objects get`.
- 768a01d: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/codemods`: `0.5.0` → `0.5.1`
  - `@cloudflare/containers-shared`: `0.22.1` → `0.23.0`
  - `@cloudflare/deploy-helpers`: `0.21.0` → `0.22.0`
  - `@cloudflare/runtime-types`: `0.1.12` → `0.1.13`
  - `miniflare`: `5.20261012.1-beta` → `5.20261019.0-beta`

## 1.0.0-beta.18

### Minor Changes

- ce05416: Add JSON map flags for API request fields.

  Supply map fields as inline JSON objects or `@path/to/file.json`, preserving
  empty maps and nested values. Required map fields must also be present when
  using `--body`.

- df8271c: Update the generated command surface for Forge OpenAPI release
  `e9f3700b7760dcc75e0301e262015ccd516d78d3`.
- b08875a: Update the generated command surface for Forge OpenAPI release
  `f816e2612cac2b5489403d1011e8ff0d362d8cf0`.

### Patch Changes

- 6808c0f: Align command metadata defaults with CLI behavior

  Only advertise defaults that generated commands actually apply, so `cf tools`
  does not imply that omitted PATCH or PUT body flags reset existing settings.
  Preserve discriminator defaults and omit defaults for conflicting, repeated,
  and JSON-valued flags consistently with the command builder.

- 00b7d2a: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/containers-shared`: `0.21.7` → `0.22.0`
  - `@cloudflare/deploy-helpers`: `0.20.3` → `0.20.4`

- 15af676: Update dependencies published from the Workers SDK repository:

  - `@cloudflare/autoconfig`: `0.7.9` → `0.7.10`
  - `@cloudflare/build-output-utils`: `0.9.2` → `0.9.3`
  - `@cloudflare/config`: `0.26.0` → `0.27.0`
  - `@cloudflare/containers-shared`: `0.22.0` → `0.22.1`
  - `@cloudflare/deploy-helpers`: `0.20.4` → `0.21.0`
  - `@cloudflare/runtime-types`: `0.1.11` → `0.1.12`
  - `miniflare`: `5.20261012.0-beta` → `5.20261012.1-beta`

- a54e630: Write Preview deployment results for Workers Builds

  Append successful `cf previews deploy` results to the output file configured by
  `WRANGLER_OUTPUT_FILE_DIRECTORY` or `WRANGLER_OUTPUT_FILE_PATH`, including the
  selected Worker name and timestamp. This lets Workers Builds display Preview
  and deployment URLs, including when the command uses `--quiet`.

## 1.0.0-beta.17

### Patch Changes

- d72b855: Honor defaults and argument overrides for path parameters

  Generated commands now honor `x-forge-params` defaults, requiredness, and
  positional placement for path parameters. A defaulted path parameter becomes
  an optional flag, and the default is used in API requests and dry-run previews.

  Defaulted path parameters no longer consume positional arguments, so commands
  can use their resource identifier as the positional while accepting a scope
  override as a flag. Path parameters without an annotated default retain their
  existing behavior unless their requiredness or placement is explicitly overridden.

## 1.0.0-beta.16

### Minor Changes

- dda9acf: Generate commands with the new Forge and its WebAssembly plugin

  cf's command generator is now a Forge plugin that the native Forge binary runs.
  The command tree it produces differs from before in a few ways.

  **Breaking:** commands whose names came from camelCase or snake_case spec names
  are now kebab-case, like the rest of cf. For example:

  - `cf accounts billing getCredits` → `cf accounts billing get-credits`
  - `cf addressing regional_hostnames list` → `cf addressing regional-hostnames list`
  - `cf analytics_engine sql query` → `cf analytics-engine sql query`
  - `cf csamScanner get` → `cf csam-scanner get`
  - `cf fieldExtractors get` → `cf field-extractors get`
  - `cf dls regional_services prefix_bindings list` → `cf dls regional-services prefix-bindings list`

  This affects 42 commands across `accounts billing`, `accounts subscriptions`,
  `addressing regional-hostnames`, `analytics-engine`, `billing profiles`,
  `cloudforce-one`, `csam-scanner`, `dls regional-services`, `field-extractors`,
  `managed-defense` and `user memberships`.

  **Breaking:** `--notification-email` is no longer a flag on
  `cf load-balancers pools bulk-edit` or `cf user load-balancers pools edit pools pools`;
  pass it with `--body`.

  Commands also gain body flags they previously could only receive through
  `--body`, for example `--allow-resource-types` and `--reject-resource-types` on
  `cf browser-run quick-action`, the address and content flags on
  `cf email-sending send`, and `--status` on `cf user memberships update` and
  `cf user invites respond`. A few flags gain enum choices, and
  `cf tunnels create --config-source` no longer defaults to `local`.

## 1.0.0-beta.15

### Minor Changes

- 2c98450: Add `cf docs search` for live Cloudflare documentation

  Search guides, tutorials, and examples with `cf docs search "schedule a worker"`.
  Return ranked JSON results with titles, descriptions, and documentation URLs
  without requiring a Cloudflare login. Include the command in agent discovery
  and explain how to fetch complete pages as Markdown.
  Record documentation search queries in telemetry with the same length limit
  and opt-out behavior as CLI command search.
  Extend the agent help disclaimer about identifying information to both search
  commands.

- 579a3b0: Fail destructive commands when noninteractive confirmation is unavailable

  Breaking change during the beta: destructive commands invoked without a terminal
  or in CI now exit with status 1 when `--force` is omitted, instead of reporting
  success after aborting. The command still prints confirmation guidance and makes
  no mutation request. Interactive declines retain their existing exit behavior.

- 22f028d: Update the generated command surface and vendored Forge packages for
  Forge OpenAPI release `0adf409896a721b233f4fb9fe61655d34ebb166c`.
- baab474: Update the generated command surface and vendored Forge packages for
  Forge OpenAPI release `3a9c5f0fb42a5ce4e8c09b78a19f6f003a2ee7c8`.
- 909e52e: Update the generated command surface and vendored Forge packages for
  Forge OpenAPI release `3fad73eb27c381031c09ccdfa28ef9352029cd5a`.
- daa2626: Update the generated command surface and vendored Forge packages for
  Forge OpenAPI release `995446172c0e88607283d1aae00f3c1f41294d4b`.
- 8be54f5: Update the generated command surface and vendored Forge packages for
  Forge OpenAPI release `af1cbe5ccd4d92c232d8cd9c10a42a49e276238c`.

### Patch Changes

- 51b8cef: Format the account-selection config hint consistently

  After you pick an account, the tip for making it the project's default now
  joins the prompt's guide, wraps to the terminal width, and keeps its snippet
  free of guide characters so it copies cleanly. When the project already has a
  `cloudflare.config.ts`, the tip names that file and shows only the `accountId`
  line to add. `--quiet` now omits the tip.

- aa1dd58: Allow dependency metadata uploads to be disabled with an environment variable

  Set `CLOUDFLARE_DEPENDENCIES_INSTRUMENTATION=false` to omit npm package dependency metadata from Worker deploys and version uploads. The variable can also be set in cf's supported `.env` files.

- a71dd9b: Reject unsupported persistence-directory overrides in `cf dev`

  `cf dev --persist-to <dir>` now reports that the option is unsupported instead of
  silently ignoring it. The validation runs before project setup or dev-server
  startup, while `cf dev --help` remains available with the option present.

- 8747bd9: Allow long-running API operations to finish

  Increase the default API request timeout from 30 to 60 seconds so Workers
  profiling captures can run for the full supported 50 seconds and return their
  results. Apply the same default to SDK and raw-response requests while retaining
  explicit timeout overrides and the exemption for binary and multipart uploads.

- 327cb9f: Use the configured project's commands on the first `cf dev` or `cf build` after setup

  When `cf dev` or `cf build` set up a project, they kept the commands and environment detected before setup. If setup changes the project's tooling, for example by setting up a Next.js project with vinext, the first run would use the old commands. cf now analyses the project again after setup, as it already did after converting a Wrangler config.

- e43963e: Send API requests through a thin client instead of the generated SDK

  Generated and hand-written commands now send their requests through a small
  built-in client rather than a generated TypeScript SDK, which shrinks the
  package. Commands send the same requests as before, with one exception:
  commands that build their JSON body from flags now always send it, as `{}`
  when no body flags are passed, instead of sometimes sending no body.

## 1.0.0-beta.14

### Minor Changes

- 1835314: Add `--dry-run` to hand-written commands

  Validate arguments and preview hand-written commands without executing their handlers. Commands with existing dry-run implementations retain their command-specific previews. Require every hand-written command to declare a dry-run strategy and option during generation.

- b18d3bc: Update the generated command surface and vendored Forge packages for
  Forge OpenAPI release `452470fdc5b20e63c0703ecd7641013545bb9cdc`.
- 4456851: Update the generated command surface and vendored Forge packages for
  Forge OpenAPI release `501f083b89efb26dccfb49369db0fe5484109b5a`.
- dc4bd05: Update the generated command surface and vendored Forge packages for
  Forge OpenAPI release `6b00f157496cd6a1792a613dc94654c51273aeb9`.
- e116362: Update the generated command surface and vendored Forge packages for
  Forge OpenAPI release `f20240cf7d68bcebb138ab5ed5240ed523cb10ef`.

### Patch Changes

- 2d61a4c: Accept `@file` values for generated string enum body flags

  Resolve file tokens before checking an enum's allowed choices, so a file containing a valid value works like a literal flag. Continue rejecting file contents outside the enum and preserve the existing choices in help.

- 7283747: Remove the fixed timeout from binary uploads

  Allow binary and multipart uploads to finish without a CLI-imposed request
  deadline, so large R2 objects are not aborted after 30 seconds. Keep the
  standard timeout for other API calls and report SDK timeouts clearly.

- 1b423f4: Keep `cf previews deploy` available in a generated command group so future schema updates can add Preview API commands without a root registration collision.

## 1.0.0-beta.13

### Minor Changes

- 459fa81: Add `cf deploy --no-provision`

  Disable automatic resource provisioning for a deployment so bindings without
  required resource identifiers fail instead of creating new resources.
  Provisioning remains enabled by default.

- f16cc97: Print a parseable version from `cf --version`

  Write the package version to stdout for `--version` and `-v`, so scripts can
  parse it directly. Interactive use keeps the branded banner on stderr.

- 07ff747: Add email protection to `cf tunnels quick-start`

  Use `--allowed-mail` to require email authentication for a temporary tunnel.
  The option accepts exact email addresses, comma-separated lists, and wildcard
  domains, and may be repeated. For example:

  ```sh
  cf tunnels quick-start http://localhost:3000 --allowed-mail "alice@example.com,*@example.org"
  ```

  Protected tunnels require `cloudflared` 2026.9.2 or later. cf checks the selected
  binary before launching and reports an upgrade error for older or unrecognised
  versions. Recipient values are excluded from cf debug logs and telemetry.

- 82bb260: Update the generated command surface and vendored Forge packages for
  Forge OpenAPI release `42e2429763eedeb45da732e171b45638c331e356`.

### Patch Changes

- 1f0303e: Avoid project setup changes during deploy dry runs

  Pass `--dry-run` to framework setup and Wrangler config conversion for `cf deploy`, `cf workers versions create`, and `cf workers triggers deploy`. If setup is needed, show the planned changes and skip the build and upload.

- fc04a74: Resolve zone names beyond the first page of an account

  Filter zone lookups by domain name so `--zone` and `CLOUDFLARE_ZONE_ID` can
  resolve zones in accounts with more than one page of zones. Cache each name
  separately within its account.

- 2d8007d: Fix JSON string highlighting for escaped quotation marks

  Keep the complete string value highlighted when JSON contains escaped quotes
  or backslashes. Non-interactive output remains plain, parseable JSON.

- f1ac89b: Allow required dependency build scripts in pnpm Worker projects

  `cf init` now writes `pnpm-workspace.yaml` when pnpm is selected, approving the
  `esbuild` and `workerd` build scripts before dependency installation. This also
  applies with `--no-install` so a later `pnpm install` succeeds on pnpm 11 and
  newer.

- e4fcd8e: Write protobuf API responses as binary output

  Recognize `application/vnd.google.protobuf` responses as binary data so generated
  commands write the raw bytes to stdout instead of decoding them as JSON. This
  allows Worker profiling responses to be redirected to a pprof file.

- 2ff6a55: Redact API schema-marked sensitive fields in generated `--dry-run` request body previews, including nested values and JSON supplied through `--body`.
- a02886b: Launch Node delegates through tinyexec on Windows

  Wrangler and Vite delegation now works for `cf dev`, `cf build`, and
  build-backed deploy commands without `spawn EFTYPE`. tinyexec uses the delegates'
  Node shebangs on Windows and preserves argument boundaries without a shell.

## 1.0.0-beta.12

### Patch Changes

- 2aea37c: Deploy SSH settings for Durable Object-managed Containers

  `cf deploy` now forwards a Durable Object-managed Container's `ssh` and `authorizedKeys` from Build Output to the Containers API.

- 8c55fb3: Recognize explicit boolean values before commands

  When a global boolean flag or alias is followed by `true` or `false`, treat the literal as its value while identifying the command. This keeps invocations such as `cf --local false complete bash` from receiving the wrong startup behavior.

## 1.0.0-beta.11

### Patch Changes

- 398a2e6: Reduce SDK client imports when running API commands.

  Generate narrow runtime imports for SDK error constructors and load the client entry directly, avoiding the API type and resource barrels while preserving error classes and request behavior.

- be8fdad: Reduce startup imports for authentication and raw API requests.

  Load token and OAuth helpers independently of the SDK client, and use the SDK error entrypoint for error handling and telemetry.

## 1.0.0-beta.10

### Minor Changes

- 5725210: Update the generated command surface and vendored Forge packages for
  Forge OpenAPI release `10cdded1d9e93c9b055e27cac83b397b2bd7f0c6`.

## 1.0.0-beta.9

### Minor Changes

- b26d943: Update the generated command surface and vendored Forge packages for
  Forge OpenAPI release `4322e43f4f29a33c7cc9be83ead916d6bc17fa73`.

## 1.0.0-beta.8

### Patch Changes

- 8782301: Update Workers authentication to the latest release

  Use `@cloudflare/workers-auth` 0.11.0 for cf's bundled authentication flows.

## 1.0.0-beta.7

### Patch Changes

- 146c3c1: Preserve existing Worker secrets during `cf deploy`

  Update `@cloudflare/deploy-helpers` to inherit secret bindings from the previous Worker version, including secrets that are not declared in `cloudflare.config.ts`. This prevents a redeploy from removing secrets added through the API or CLI. Align the other workers-sdk packages used by cf with their current releases.

## 1.0.0-beta.6

### Patch Changes

- 3d4dbc1: Reject local mode for Worker version uploads and trigger deployments

  Fail `cf workers versions create --local` and `cf workers triggers deploy --local` before building or making deployment API requests, including with `--prebuilt` or `--dry-run`. These commands only support remote deployment; their help now explains this restriction instead of advertising local simulation options.

- 57dc71d: Fix `cf registrar registrations check` so positional domains are sent in the request body.

  Allow several domains as separate positional arguments, including in the registrar sandbox command, and show the same body in `--dry-run` output.

## 1.0.0-beta.5

### Patch Changes

- adf3373: Update autoconfig and codemods for setup and migration fixes

  Use the autoconfig release that generates `cf workers types` for cf projects. Use the codemods release that reports Vite source map and asset migration guidance accurately.

## 1.0.0-beta.4

### Minor Changes

- 7da026f: Offer to migrate Wrangler projects before running autoconfig

  When `cf dev`, `cf build`, or the build phase of `cf deploy` finds a Wrangler
  JSON, JSONC, or TOML configuration in a project that is not yet configured for
  cf, it now offers to run the existing `cf migrate` flow. Accepting the prompt
  migrates the project and continues the requested command; declining preserves
  the existing autoconfig behavior. Non-interactive runs do not migrate
  automatically.

- 900c9ac: Expose `cf workers secrets update` and `cf workers secrets bulk`.

### Patch Changes

- 0d3e88b: Allow prebuilt Build Output with a recorded mode to deploy without `--mode`

  Validate the recorded build mode when a command explicitly requests a mode. This lets `cf deploy --prebuilt` use output from Vite and other builders that record their default mode without requiring the user to repeat it. Use the account ID and compliance region recorded in Build Output without reevaluating source config. When the output omits an account ID, use environment or profile account selection in the built region.

- 8797f9a: Run Vite development and build commands for Next.js projects that have vinext installed.

## 1.0.0-beta.3

### Minor Changes

- 804b62d: Nest CLI telemetry settings under cf cli

  Move telemetry settings from `cf telemetry` to `cf cli telemetry`.

- f3934b9: Choose the `cf migrate` bundler from the project

  `cf migrate` now uses the Vite bundler only when `@cloudflare/vite-plugin` is declared next to the Wrangler configuration, and uses the Wrangler bundler otherwise. Previously, every project defaulted to Vite, so migrations of non-Vite Workers reported Vite-only follow-ups even though `cf build` would continue to use Wrangler. Pass `--bundler vite` or `--bundler wrangler` to choose explicitly.

- b4112c2: Allow `cf` commands to use these variables from `.env` files:

  - `CLOUDFLARE_ACCESS_CLIENT_ID`
  - `CLOUDFLARE_ACCESS_CLIENT_SECRET`
  - `CLOUDFLARE_ACCOUNT_ID`
  - `CLOUDFLARE_API_TOKEN`
  - `CLOUDFLARE_COMPLIANCE_REGION`
  - `CLOUDFLARE_ZONE_ID`
  - `WRANGLER_API_ENVIRONMENT` (legacy)

  The allowlist is intentional: other variables, such as
  `CLOUDFLARE_API_BASE_URL`, are not loaded from project files. Files are merged
  from lowest to highest precedence: `.env`, `.env.local`, then, when `--mode` is
  set, `.env.<mode>` and `.env.<mode>.local`. Values already present in the
  process environment override every file.

  File values are applied only while the relevant part of `cf` is running and
  are removed afterward. Mixed commands such as `deploy` run their delegated
  build before loading the values, then make their API calls with the values
  available. When a cloudflared-backed command needs file values, it makes them
  available only while `cf` resolves configuration or makes API calls, then
  restores them before starting cloudflared.

- ef96427: Add `cf pages deploy` with Pages deployment guidance

  Direct existing legacy Pages projects to `wrangler pages deploy` when a Wrangler
  Pages cache exists. Direct new projects to `cf deploy` for Pages on Workers
  without attempting a deployment.

- 804b62d: Record CLI search queries and pseudonymous agent session keys in usage telemetry,
  with coverage for hand-written Access and Tunnel commands and completion setup.
- 3a0d8a2: Use the Vite plugin v2 beta for delegated Worker development and builds

  Require the Vite plugin v2 beta delegate and recommend installing it through
  the `beta` npm tag. Projects using delegated Vite commands must upgrade because
  Vite plugin v1 is no longer accepted as a local runtime implementation.

### Patch Changes

- 804b62d: Honor DO_NOT_TRACK=1 as an opt-out for cf telemetry.
- 8d04f8f: Only list delegated environment overrides when `DEBUG` is set

  `cf dev` and `cf build` still announce the framework command they delegate to,
  but the registry and build-output environment variables passed to it are now
  printed only when `DEBUG` is set.

## 1.0.0-beta.2

### Minor Changes

- c91850c: Add `cf access curl`

  Make authenticated curl requests to Access applications while preserving curl
  arguments after `--` and cloudflared's optional unauthenticated fallback.
  The fallback accepts cloudflared's `--allow-request` and `-ar` spellings.

- bc5a76d: Add `cf access login`

  Authenticate with an Access application through the managed cloudflared binary.
  FedRAMP projects use the corresponding Access flow automatically.

- b893188: Add `cf access ssh-config`

  Print cloudflared-backed SSH configuration, including short-lived certificate
  configuration when requested.
  The generated configuration invokes `cloudflared access ssh-gen` for
  certificate renewal.

- 8b37b80: Add `cf access ssh-gen`

  Generate a short-lived Access SSH certificate through the managed cloudflared
  binary.
  FedRAMP projects use the corresponding certificate flow automatically.

- 2d22c8e: Add `cf access tcp`

  Proxy TCP, SSH, RDP, and SMB connections through Access. Service-token secrets
  are passed to cloudflared through its environment rather than its arguments.

- 8de820c: Add `cf access token`

  Print the cached JWT for an Access application through the managed cloudflared
  binary.
  The application URL follows cloudflared's positional command contract.

- dce3a84: Add `cf migrate` for Wrangler projects

  Convert a Wrangler JSON, JSONC, or TOML configuration to `cloudflare.config.ts` using `@cloudflare/codemods`. The command supports Vite and Wrangler bundlers, dry runs, clean-worktree protection, and reports any manual follow-up work left by the migration. Pass `--no-install` to skip installing `cf` in the migrated project.

- 510cd7f: Add `cf init` for creating and setting up projects

  `cf init [directory]` creates a hello-world Worker in a new or empty directory (a `.git` directory is allowed) using the `@cloudflare/vite-plugin` v2 beta, then installs dependencies with the package manager you pick. After installing, it generates `.cloudflare/types/index.d.ts` with the same generator as `cf workers types`; with `--no-install`, `cf dev` or the new project's `typecheck` script (`cf workers types && tsc`) generates them later. Directories that already contain files are configured with autoconfig instead. If you leave out the directory, cf asks which one to use, and it shows the target before making changes. When it finishes, cf lists the next steps, starting with `cf dev`. `cf init workers [directory]` is the default initializer and currently behaves the same way, leaving room for other product initializers.

  ```sh
  cf init my-worker
  ```

- 1d49813: Add local command discovery with `cf cli search`

  Search the complete CLI command catalogue, including hidden commands, and return five ranked JSON matches with short summaries. Show agent-specific discovery guidance before help output when an agent is detected. API command help now points to `cf schema` for the exact request details.

- 0aa8371: Add `cf tunnels diag`

  Collect logs, metrics, system information, and network diagnostics from a local
  cloudflared instance.
  Target a specific metrics endpoint, container, or Kubernetes pod and omit
  individual diagnostic sections when needed.

- 2568df0: Add `cf tunnels login`

  Authorize cloudflared in the browser and download the origin certificate
  required for locally managed tunnels. FedRAMP projects use cloudflared's
  FedRAMP login endpoint automatically.

- 227ac5f: Add `cf tunnels ready`

  Check the readiness endpoint of a local cloudflared instance. The `--metrics`
  address is required.

- b2a8f73: Add `cf tunnels tail`

  Stream structured logs from remote cloudflared connectors, with filters for
  connectors, events, levels, and sampling.
  Management tokens can be supplied through `TUNNEL_MANAGEMENT_TOKEN` so they do
  not appear in the long-lived cf process arguments.

### Patch Changes

- d41736b: Improve terminal colour contrast on light and dark backgrounds.

  Route terminal styling through a semantic palette designed to remain legible on both light and dark backgrounds.

- 095aab5: Summarize long OAuth scope lists after login

  Show the full OAuth scope list when five or fewer scopes were selected. For
  larger selections, show the scope count and direct users to `cf auth whoami`
  for the complete list.

## 1.0.0-beta.1

### Minor Changes

- 318864a: Add `--worker` to Build Output deploy workflows

  `cf deploy`, `cf previews deploy`, `cf workers versions create`, `cf workers triggers deploy`, and `cf workers check` now accept `--worker <name>` to use a named Worker from the Build Output instead of the default Worker. The name matches the Worker's configured name. An unknown name fails before any API request and lists the available Workers.

- 48ea34c: Update the generated command surface and vendored Forge packages for
  Forge OpenAPI release `9ce6bb8d58de35e7efd8bedc4b398b69fc1a8025`.

## 1.0.0-beta.0

### Major Changes

- bb11d12: Release the cf 1.0 beta

  Begin the public beta series for cf 1.0. Changesets will publish this release
  and subsequent prereleases under the `beta` npm dist-tag.

## 0.15.0

### Minor Changes

- 015751c: Show available npm updates in the interactive version banner and refresh the
  cached latest version once a day in a detached background process.
- 8786c88: Add a `cloudflare` bin alias

  Installing `cf` now also provides a `cloudflare` command that runs the same
  CLI as `cf`. Local-install delegation still resolves the `cf` bin entry.

- 0957f83: Name renamed API inputs from their Fern names

  Generated flags and positionals for renamed inputs take their names from `x-fern-parameter-name` on path, query, and header parameters and from `x-fern-property-name` on request-body properties at any depth. Path parameters honour these renames, and the request URL, SDK call, and `--dry-run` preview read the renamed argument.

  Flags that change with this release: `mesh nodes` commands take `--node-id`, `ai-search` namespace-scoped commands take `--namespace` and `--instance-id`, `ai-search tokens get|update|delete` take `--token-id`, `ai-search move` takes `--source-namespace`, `workflows instances create` takes `--instance-retention-success` and `--instance-retention-error`, `hyperdrive create` takes `--integration-integration`, and `cloudforce-one threat-events create` takes `--account-id-body`.

- 10594b9: Move Quick Tunnel and named Tunnel run commands under `cf tunnels`.

  Use `cf tunnels quick-start <url>` instead of `cf tunnel quick-start <url>`,
  and `cf tunnels run [tunnel]` instead of `cf tunnel run [tunnel]`.

- e62b730: Support Containers in Worker Preview deployments

  Deploy Container applications declared in Preview Build Output alongside their Worker, including locally built images. Preserve local images so a Preview can be redeployed from the same Build Output.

- 1fe5dbd: Remove `cf agent-context` and the generated `agent-context.json` catalogue.

  Use `cf schema` for request and response schemas, `cf tools` for MCP tool
  definitions, or `--help` for command usage.

- c6f7502: Update the generated command surface and vendored Forge packages for
  Forge OpenAPI release `089e233b40b224ada94b473a441384b1331cee75`.

### Patch Changes

- 478ed10: Command listings and shell completions show concise OpenAPI operation summaries. Leaf command help and MCP tool definitions show the full operation descriptions.
- 015751c: Skip update checks when shell completion follows a global option value.

  Recognise the completion command without mistaking a value such as a profile named `complete` for the command.

- 12433b0: Add `cf login` as a compatibility alias for `cf auth login`

  Users familiar with `wrangler login` can keep using the same command shape. cf
  runs the standard `cf auth login` flow and notes that authentication commands
  are under `cf auth`.

## 0.14.0

### Minor Changes

- 7a74e9d: Replace third-party coding-agent detection with first-party contract detection
  and record the detected harness identifier on command telemetry.
- 8143f34: Add `cf previews deploy` for Worker Preview deployments.
- d87bfcd: Add temporary Quick Tunnels with `cf tunnel quick-start`

  Expose a local service through a randomly assigned `trycloudflare.com` URL
  without requiring a Cloudflare account. cf downloads and manages the required
  cloudflared binary and stops it when cf exits.

  ```sh
  cf tunnel quick-start http://localhost:3000
  ```

- 6e56dd4: Add `cf tunnel run` for starting named Cloudflare Tunnels with the cf-managed
  cloudflared binary. The command can fetch a run token with the current cf
  authentication or accept an explicit token, matching Wrangler's command
  surface.
- dd5b6c1: Update the generated command surface and vendored Forge packages for
  Forge OpenAPI release `340185328910f351dff68f3c3296228af5f353a0`.
- 8811b4e: Add `cf workers types`

  Generate `.cloudflare/types/index.d.ts` from the Worker defined in
  `cloudflare.config.ts`, including compatibility-date-specific runtime types by
  default. Pass `--include-runtime=false` to generate config-inferred types only.

### Patch Changes

- 2f9a350: Make deploy dry runs send no API requests

  `cf deploy --dry-run`, `cf workers versions create --dry-run`, and
  `cf workers triggers deploy --dry-run` no longer resolve credentials or an
  account. Previously `cf deploy --dry-run` still looked up the Worker's latest
  deployment with an empty token, which the API rejected with error 9106.

- e199b4f: Make `@cloudflare/config` and `@cloudflare/build-output-utils` runtime dependencies
- 8143f34: Require commands that consume prebuilt Build Output to pass the same `--mode` recorded when the artifact was built. This applies to `cf deploy`, `cf previews deploy`, `cf workers versions create`, `cf workers triggers deploy`, and `cf workers check` when using `--prebuilt`.
- 4a3c775: Validate Build Output mode before deploying

  Deploy commands now verify that Build Output was produced with the mode requested by `--mode`. This prevents an existing or newly built artifact for one deployment target from being uploaded to another target accidentally.

## 0.13.0

### Minor Changes

- 3790a55: Regenerate the CLI from Forge OpenAPI revision `29a99767`

  Update the generated SDK and command surface to the 2026-09-22 public API
  specification. This refresh adds newly published operations, removes operations
  that are no longer surfaced, and incorporates updated request and response
  schemas.

- 7d6fd80: Add opt-out anonymous usage telemetry.

  cf now collects non-user-identifying command usage, sanitized flags, duration,
  error type, and environment metadata to help prioritize fixes and improvements.
  Positional values, account and zone identifiers, request bodies, file contents,
  error messages, and credentials are never collected. Telemetry can be disabled
  with `cf telemetry disable` or `CF_SEND_TELEMETRY=false`.

- 76ea082: Regenerate the CLI from Forge OpenAPI revision `d92075c0`

  Update the generated SDK and command surface to the 2026-09-23 public API
  specification. This refresh adds Managed Defense vulnerability discovery,
  moves Calls and MOQ operations under Realtime, restores Spectrum analytics,
  and incorporates updated request and response schemas.

## 0.12.0

### Minor Changes

- 5aa6d11: Add Container build, push, and deploy workflows

  - `cf containers build <path> --tag <name:tag> [--push]`
  - `cf containers push --tag <name:tag>`
  - `cf deploy [--containers-rollout immediate|gradual|none]`
  - `cf workers versions create`

  `cf containers build` builds an image from a Dockerfile and can upload it to
  Cloudflare's managed registry with `--push`. Use `--path-to-docker` to select a
  Docker binary. Builds without `--push` do not require Cloudflare credentials.

  `cf containers push` uploads an existing local image to Cloudflare's managed
  registry.

  `cf deploy` now consumes standard and Durable Object-managed Container
  configuration and images from Workers Build Output. It uploads local images and
  applies supported application settings for Containers referenced by the Worker.
  Use `--containers-rollout` to select an immediate or gradual rollout, or `none`
  to leave deployed Containers unchanged.

  `cf workers versions create` records Container metadata and prepares referenced
  and local images for Durable Object-managed Containers. It does not apply
  Container applications.

- 5a8e8cd: Add `cf containers images list` and `cf containers images delete`

  List managed registry images and delete an image tag with `cf containers images delete <image:tag>`.

- 5c028ca: Add `cf containers ssh`

  Connect to a running Container with `cf containers ssh <id>`.

- e1f443e: Support the current Cloudflare config and Build Output Specification

  Load project account and compliance settings from the `defineConfig()` default
  export. Update `cf build`, `cf deploy`, `cf workers versions create`, `cf
  workers check`, and `cf workers triggers deploy` to consume the latest Build
  Output v0 resource files. Delegated build and dev commands now require
  `@cloudflare/vite-plugin` 1.57.0 or newer, or Wrangler 4.136.0 or newer.

- b132b1b: Forward modes to detected framework commands

  `cf build --mode <mode>` and `cf dev --mode <mode>` now forward the selected
  mode when the detected framework command supports it. Unsupported modes fail
  before invoking an incompatible command.

## 0.11.0

### Minor Changes

- 55ec2b8: Improve domain registration safety and extension-specific input

  Check authoritative availability and pricing before collecting registration
  input, then show a detailed billable review and require explicit confirmation
  before submission. Recheck availability after interactive input so the quoted
  price and registration status are current.

  Load extension-specific schemas at runtime to validate registration fields,
  accept reusable contacts from inline JSON or an `@file`, and return structured
  missing fields from partial dry runs. Agents can use those labelled choices and
  acknowledgements to complete the body before checking availability and asking
  for approval to register.

- a84b2ea: Suggest close visible command names when users mistype top-level or nested commands. Hidden commands remain excluded, while unrelated input and existing help behavior remain unchanged.
- a30239f: Register `--mode` as a global flag

  Use the selected mode when evaluating function-form exports from
  `cloudflare.config.ts`, while continuing to forward it to project development
  and build implementations. API fields that would collide with the global flag
  are temporarily omitted from generated and runtime-schema flags. Body fields
  remain available through `--body`; query, path, and header fields are
  temporarily unavailable until the upstream schemas stop using the reserved
  name.

- 44d5123: Move Worker version and trigger commands under `cf workers`

  **Breaking:** Rename `cf versions upload` to `cf workers versions create` and
  `cf triggers deploy` to `cf workers triggers deploy`; the old root command
  paths are no longer available. `cf workers versions create` now uses cf's
  Build Output workflow: it builds the project unless `--prebuilt` is passed,
  then uploads a Worker Version without deploying it. Scripts that used the
  former generated `cf workers versions create` request-body flags must migrate
  to Build Output and the command's build and upload options.

- 528c84e: Support JSON-valued flags for arrays of objects in API request bodies. For
  example, `cf workers deployments create --versions '[{"version_id":"v1","percentage":100}]'`
  now builds the corresponding `versions` array without requiring `--body`.
- 3c95154: Add `--prebuilt` support to `cf workers triggers deploy`

  Skip the project build and apply triggers from existing Build Output when the
  flag is passed.

- 85a1187: Add `cf workers check` startup profiling

  Profile a Worker's local module-evaluation startup and write a Chrome DevTools CPU profile. The command builds through cf's standard Build Output flow by default, or consumes existing output with `--prebuilt`.

- fd3a6c8: Use OAuth device authorization by default

  `cf auth login` and `cf auth create` now use the OAuth 2.0 Device
  Authorization Grant, so authentication works in containers, Codespaces, remote
  VMs, and SSH sessions without exposing a localhost callback. Pass `--no-device`
  to use the previous localhost callback flow. First-use account resolution also
  uses device authorization, and explicit `--scopes` now accepts the full scope
  catalog registered for cf's production OAuth app without changing the default
  permissions.

### Patch Changes

- 44d5123: Skip API token resolution for upload dry runs

  `cf deploy --dry-run` and `cf workers versions create --dry-run` now validate
  Build Output and preview the upload without loading an API token. Account
  resolution is still required, but users with an account configured can run
  these checks without logging in.

- 8be2717: Format delegated environment overrides as a readable list

  `cf dev` and `cf build` now display environment overrides on separate indented lines, with count-aware labels for easier scanning.

- 143c126: Filter generated commands by `x-fern-audiences`, excluding operations that do
  not target `cf-cli` when audiences are explicitly declared.
- 44d5123: Publish complete metadata for hand-written commands

  Include hand-written command paths and options in `_meta/commands.json`, so
  shell completions, MCP tool definitions, and agent context cover the complete
  CLI surface. Also publish `_meta/hand-written-commands.json` with command
  provenance and override details for documentation and tooling consumers.

- 566bf7e: Update `@cloudflare/autoconfig` to 0.4.5 and `@cloudflare/config` to 0.12.0.

## 0.10.0

### Minor Changes

- 54160ed: Regenerate the CLI from Forge OpenAPI revision `cb229d4a`

  Update the generated SDK and command surface to the 2026-09-08 public API
  specification. This refresh adds newly published operations, removes operations
  that are no longer surfaced, and incorporates updated request and response
  schemas.

- 5322bc8: Add OSC 9;4 terminal progress support

  Supported terminals can now show indeterminate `cf` progress outside the terminal buffer, such as in the tab title area or OS taskbar. Set `CF_NO_OSC_PROGRESS=1` to disable this globally, or `CF_FORCE_OSC_PROGRESS=1` to enable it for an unrecognized compatible terminal.

### Patch Changes

- 3e65350: Use the available terminal width when rendering help

  Previously, yargs limited help output to 80 columns even in wider terminals,
  causing command descriptions to wrap unnecessarily. Help output now uses the
  detected terminal width while retaining the 80-column fallback when no width is
  available.

## 0.9.1

### Patch Changes

- 9046bf3: Fix `cf auth login` OAuth scope validation.

## 0.9.0

### Minor Changes

- d1ccf04: Make `cf registrar registrations create` aware of per-TLD requirements

  Registration requirements differ per extension — `.travel` requires a
  "travel industry" acknowledgement, `.uk` requires a registrant type — and those
  rules live in the extension's registration schema, not in the OpenAPI spec,
  where `acknowledgements` and `contract_extensions` are untyped objects and the
  registrant address is missing entirely. The generated command's static fields
  could not express extension-specific registration requirements.

  The command now fetches the extension's schema
  (`GET /registrar/extensions/{name}`) and drives itself from it:

  - The domain is a positional: `cf registrar registrations create example.travel`.
    Its extension is derived from the name (longest suffix first, so `co.uk` beats
    `uk`), or set explicitly with `--extension`.
  - `cf registrar registrations create <domain> --help` lists the fields **that
    extension** requires, nested ones included
    (`--contacts-registrant-postal-info-name`). Without a domain, `--help` makes
    no network request.
  - Required fields you didn't pass are prompted for interactively, including
    registry acknowledgements; non-interactive runs get one clear
    `--<flag> is required` error instead.
  - Input is validated against the schema — required fields, enums, `const`
    acknowledgements, string patterns, and numeric bounds — before anything is
    sent.
  - `--body '<json>'` still takes a complete payload and skips the schema lookup;
    its `domain_name` can supply the positional domain, and conflicting input is
    rejected before confirmation.

  **Registration is now confirmation-gated.** It charges the account's default
  payment method and cannot be refunded, so it prompts before registering; pass
  `--force` in scripts. A non-interactive run without `--force` aborts without
  registering.

- 9a2c982: Add autoconfig routing to `cf dev`, `cf build`, `cf deploy`, and `cf versions upload`

  `cf dev` and `cf build` now detect and configure supported projects before running their canonical framework command or an installed Cloudflare implementation. Before uploading, `cf deploy` and `cf versions upload` follow the same build behavior as `cf build`. Pass `--prebuilt` to upload existing build output without building.

- 5018dec: Regenerate the CLI from Forge OpenAPI revision `730ac0e5`

  Update the generated SDK and command surface to the 2026-09-01 public API
  specification. This refresh adds newly published operations, removes deprecated
  operations that are no longer surfaced, and incorporates updated request and
  response schemas.

- c259f23: Spawn Miniflare for `--local` instead of requiring a running dev session

  `cf <command> --local` now starts Miniflare over cf's persisted state and
  disposes it after the command, so no dev server needs to be running.
  `--local-endpoint` is replaced by Wrangler-compatible `--persist-to <dir>`.
  Unsupported explorer routes tell users to retry without `--local`, and shared
  storage avoids concurrent writers to the same state tree.

- 318f1f3: Export Cloudflare configuration helpers from `cf/config`

  `cf/config` now provides the complete typed configuration-authoring API used by `cloudflare.config.ts`.

- 0885f02: Support partial Build Output Worker manifests

  Update the experimental Build Output dependencies so Worker manifests declare
  whether their module inventory is complete. Partial manifests now discover
  JavaScript modules and source maps before `cf` assembles the deployment bundle.

- d1ccf04: Flatten nested runtime-schema objects into per-field flags

  Commands backed by runtime JSON schemas now expose nested object properties as
  kebab-joined flags. For example, `cf ai run` accepts
  `--web-search-options-user-location-city London` and assembles the corresponding
  nested request body, matching flags generated from documented API schemas.

  This replaces the single JSON flag previously emitted for an introspectable
  nested object. Use the new child flags, or `--body` when passing the complete
  object as JSON.

- 432d3de: Add `cf d1 migrations` for D1 database migrations

  Closes the gap that kept migrated repos on a `wrangler.jsonc` and a `wrangler`
  devDependency for one job. Three subcommands:

  - `cf d1 migrations apply <database>` — apply every unapplied migration
  - `cf d1 migrations list <database>` — report unapplied migrations as JSON
  - `cf d1 migrations create <message>` — scaffold a numbered migration file

  The database is identified by **ID only**, used verbatim in API requests; names
  and binding names are not accepted. `--dir` (default `./migrations`), `--pattern`
  (default `<dir>/*.sql`) and `--table` (default `d1_migrations`) are flags rather
  than Worker config, so the command does not read Worker definitions. `apply` and
  `list` still use normal account resolution, including the project `settings`
  export. `cf d1 migrations create` needs no credentials and makes no network
  calls.

  Bookkeeping is wire-compatible with `wrangler d1 migrations apply` — same
  `d1_migrations` table shape, same `<dir>`-relative recorded names, same numeric
  ordering — so a project can switch between the two without replaying or
  mis-ordering migrations. Pass `--dir <dir> --pattern "<dir>/*/migration.sql"`
  for Drizzle's nested layout. The optional `--table` flag only changes the name
  of the Wrangler-compatible bookkeeping table.

  The persisted bookkeeping contract matches Wrangler. cf deliberately takes
  flags instead of Wrangler config, requires a database ID, and renders results as
  JSON.

  `--local` applies and lists migrations against Miniflare's persisted D1 state,
  with Wrangler-compatible `--persist-to` support and no Cloudflare credentials.

### Patch Changes

- fec31d6: Support the Build Output Specification settings config that records the build mode.
- 057a1c1: Unwrap paginated command output so JSON contains the result array instead of the SDK response envelope.
- a48370b: Allow delegated development tools to use cf authentication

  cf now identifies itself to delegated development tools so integrations can select cf's authentication profiles instead of Wrangler's. The bundled workers-auth package is also updated to the current compatible version.

- 6f0eb22: Support Build Output trees containing multiple named Workers while continuing to deploy the default Worker.
- d1ccf04: Send unconstrained schema fields as JSON instead of text

  Commands driven by a runtime schema (`cf ai run`, `cf registrar registrations
  create`) type a field the schema says nothing about — `{}`, as Workers AI
  declares `response_format.json_schema` — as a string. `--response-format-json-schema
  '{"type":"object"}'` therefore arrived at the API as that literal text rather
  than as an object.

  Such a field now takes a JSON value, falling back to the literal text when the
  value isn't JSON, so a field that constrains nothing still accepts anything.

- d1ccf04: Resolve the account for schema-backed `--help` without signing in again

  `cf ai run <model> --help` and `cf registrar registrations create <domain>
  --help` fetch a schema, so they need an account ID, and they resolved one from
  the environment and `cloudflare.config.ts` only. A signed-in user with neither
  set was told to `cf auth login` — while every other command worked, because
  those consult the account cache and auto-select a sole account.

  Both `--help` screens now do the same: the profile's cached account, then the
  one account the credentials can see. Several accounts with none chosen still
  prints the fallback rather than interrupting `--help` with a picker.

  When the account resolves but the API turns the request down, the reason now
  says what to do about it: update `CLOUDFLARE_API_TOKEN` or run `cf auth login`
  for rejected credentials, and check token permissions for one missing scope.

## 0.8.0

### Minor Changes

- 4cbe28e: Add `cf deploy --dispatch-namespace`

  Users can now deploy Workers for Platforms user Workers to a dispatch namespace with `cf deploy`.

- 4cbe28e: Add `cf deploy --secrets-file`

  Users can now upload secrets from a JSON or dotenv file when deploying a Worker.

- 7f55891: Add `cf triggers deploy` for deploying Worker trigger configuration after a versions upload.
- 661a07a: Give `cf ai run` per-model input flags

  `/ai/run/{model_name}` accepts a different request body for every model, so the
  generated command could only ever offer the union of a few models' fields
  (`--text`, `--prompt`, `--guidance`, …) — accurate for none of them. `cf ai run`
  is now hand-written and reads the chosen model's input schema from
  `/ai/models/schema` at run time:

  - `cf ai run <model> --help` lists **that model's** fields, with types, defaults
    and enum choices. `cf ai run --help` on its own makes no network request.
  - Input is validated against the model's schema before the request goes out, so
    a mistyped or missing field fails with the field's own name instead of an
    opaque API error. Array and object fields take one JSON value.
  - `--body '<json>'` (or `--body @payload.json`) still takes a raw payload, and is
    the fallback when the schema can't be fetched — offline, unauthenticated, or a
    model this account can't access.
  - Binary model responses, including generated audio and images, are written to
    stdout byte-for-byte so they can be redirected to a file.

  **Breaking:** the old flag union is gone. Fields that models genuinely accept
  (`--prompt`, `--max-tokens`, …) still work, now validated per model; flags that
  no longer apply to the chosen model are rejected rather than silently sent.

### Patch Changes

- 4cbe28e: Upload sourcemaps from Build Output manifests

  `cf deploy` now uploads sourcemaps whenever they are included in the Build Output manifest.

## 0.7.0

### Minor Changes

- 4a08aaf: Remove legacy context commands and configuration

  `cf context`, `.cfrc`, and `~/.config/.cf/config.json` are no longer supported. Configure account and compliance-region defaults through the named `settings` export in `cloudflare.config.ts`; provide zones with `--zone` or `CLOUDFLARE_ZONE_ID`. The one-time shell-completion tip is preserved in cf's canonical global state directory.

- 57ed8a2: Resolve project account and compliance-region defaults from `cloudflare.config.ts`

  Account and compliance-region selection now check the named `settings` export after their environment variables. API requests no longer resolve `accountId` or `complianceRegion` from `.cfrc` or cf's global user defaults.

### Patch Changes

- c540388: Include authorised accounts in `cf auth whoami` output

  The command now returns an `accounts` array containing the ID and name of
  each account available to the active credentials. Account discovery is
  paginated and permission-aware, and failures do not hide other authentication
  details.

- 9f77694: Ignore hidden API operations that do not declare a successful response during generation.

## 0.6.0

### Minor Changes

- 0b8f7d2: Read the Build Output Specification via `@cloudflare/build-output-utils`

  `cf build` and `cf deploy` now read the build output through the shared
  `@cloudflare/build-output-utils` package instead of a hand-rolled reader.
  This adopts the current spec shape: `readBuildOutput()` returns a
  `workers` array (currently always the single `default` Worker at
  `.cloudflare/output/v0/workers/default/`), whose config is named
  `config.json` (previously `worker.config.json`), plus an optional
  top-level `config.json` holding shared settings. cf consumes the one
  `default` Worker (`workers[0]`).

  This is an experimental feature; build tools emitting the older
  `worker.config.json` layout must update to the `default`-Worker
  `config.json` shape.

### Patch Changes

- 494ff9d: Reuse workers-auth for account selection

  Account resolution continues to honor `CLOUDFLARE_ACCOUNT_ID`, `.cfrc`, and account defaults stored in cf's user configuration before delegating discovery to the shared workers-auth flow. A single accessible account is selected automatically, while an interactive selection is cached so subsequent commands do not prompt again.

## 0.5.0

### Minor Changes

- 843233a: Add profile support:
  - Manage named OAuth profiles with `cf auth create`, `delete`, `activate`, `deactivate`, and `list`.
  - Select a profile for one command with `--profile`, or bind one to a directory with `cf auth activate`.
  - Credential selection follows this order: `CLOUDFLARE_API_TOKEN`, `--profile`, the nearest directory binding, then the default profile.

## 0.4.0

### Minor Changes

- 110aee6: Re-vendor forge against the 2026-07-20 public API spec

  Bumps the vendored `@cloudflare/forge` and `@cloudflare/forge-transformer-sdk-ts` tarballs to `PUBLIC_OPENAPI_REVISION` `4f820945` (the 2026-07-20 public spec) and regenerates the command surface — 119 products / 2682 commands. `autorag` is now surfaced as `ai-search`.

- b9ccd5a: Adopt the shared cf authentication layer

  Use `@cloudflare/workers-auth/cf` for OAuth identity, scopes, credential storage, refresh, and future keyring support. OAuth credentials now use the shared JSON profile layout under the Cloudflare config directory.

  `cf auth login` also gains `--browser` / `--no-browser` (print the auth URL instead of opening a browser) and `--scopes` (request a specific set of OAuth scopes).

## 0.3.0

### Minor Changes

- 4bafe9f: Generate and use the Fern SDK from the same OpenAPI bundle as the CLI commands.

### Patch Changes

- 4bafe9f: Preview the actual parsed and reconstructed request body in generated command dry runs.

## 0.2.0

### Minor Changes

- f0e27dd: Add compliance region to project context

  `cf context set compliance-region public|fedramp_high` stores the compliance
  region in `.cfrc` or user config. Also resolved from `CLOUDFLARE_COMPLIANCE_REGION`.
  When set to `fedramp_high`, API requests route to `api.fed.cloudflare.com`.

- de5f1bd: Support Durable Object exports on deploy

  Bump `@cloudflare/deploy-helpers` to `0.4.0` (and its peers `@cloudflare/workers-utils` to `0.26.0` and `@cloudflare/workers-auth` to `0.4.2`), which removes the `"Durable Object exports are not currently supported."` error and enables real Durable Object export handling during `cf deploy` and `cf versions upload`.

- 16d17fb: Add `--dry-run`, `--message` and `--tag` args to `cf deploy`
- 16d17fb: Turn on strict mode in `cf deploy`
- 16d17fb: Add `cf versions upload` command to upload a new Worker Version without deploying it

### Patch Changes

- e9deb90: Surface body `account_id` / `zone_id` fields as flags when they aren't URL path params

  The generator dropped any body field named `account_id` / `accountId` /
  `zone_id` / `zoneId` on the assumption it was the context-resolved
  path-param container. That assumption is wrong for operations that
  carry such an id in the request body rather than the URL — e.g.
  `cf r2 buckets domains custom create` (required body `zoneId`),
  `cf zones create` (body `account.id`), `cf workers domains update`, and
  `cf secrets-store system-stores create`. The skip is now path-aware:
  the field is dropped only when the operation's URL actually templates
  that container, so these commands now expose the corresponding
  `--zone-id` / `--account-id` flag.

- 2c7058b: Restore discriminator field default on oneOf bodies

  The `--type` flag on `workers secrets update` lost its `default: "secret_text"` when the conflicts-suppress-default rule was introduced, causing an unhelpful interactive prompt asking users to pick between `secret_text` and `secret_key`.

- 50c8318: Percent-encode path params in raw-URL request codepaths

  Commands that build the request URL themselves rather than calling the
  typed SDK method — the `--body` escape hatch, raw-bytes/raw-text
  responses (`fetchRawBytes`, e.g. `cf kv keys get`), multipart and
  `--file` uploads, and header-bearing ops — previously embedded path
  params into the URL un-encoded. A subject id containing a
  URL-significant character (e.g. a KV key `foo/bar`) split into extra
  path segments and hit the wrong resource. These params are now
  `encodeURIComponent`-encoded to match the typed SDK's behaviour, and
  `--dry-run` previews the same encoded URL.

- e9deb90: Make the group-implies `.check()` discriminator-aware for `oneOf` bodies

  A nested `oneOf` body object (e.g. pipelines `sinks create`'s `config`,
  which is R2-credentials vs `r2_data_catalog`) surfaces a single flattened
  set of `--<parent>-*` leaves spanning every variant, and forge marks
  each variant's required leaves with `required: true`. The generated
  group-implies `.check()` demanded **all** of them whenever any
  `--<parent>-*` flag was set, so supplying one variant's fields tripped
  the check demanding another variant's required leaves — leaving
  `--body` as the only way to reach non-first variants.

  The `.check()` is now variant-aware: a required leaf that `.conflicts()`
  with a flag the user actually set belongs to a different `oneOf`
  variant and is no longer demanded. This is derived purely from the
  existing `oneOf` conflict metadata and is a pure relaxation (it never
  rejects a previously-valid invocation). Both
  `cf pipelines sinks create --type r2 …` and `--type r2_data_catalog …`
  are now expressible via per-field `--config-*` flags; the same fix also
  unblocks `cf abuse-reports create`.

- f0e27dd: Rename `CLOUDFLARE_BASE_URL` to `CLOUDFLARE_API_BASE_URL`

  Aligns the env var name with `@cloudflare/workers-utils` and wrangler.

## 0.1.0

### Minor Changes

- f6f4c4f: Add `cf build` command

  `cf build` now discovers the project's Cloudflare implementation and delegates to its `build` verb. `cf deploy` runs the same build step before uploading unless `--prebuilt` is passed, and successful builds are validated against the Build Output Specification before deployment continues.

- 3939c4c: Replace the handrolled OAuth implementation with the shared `@cloudflare/workers-auth` package

  `cf auth login` / `logout` / `whoami` now use Cloudflare's shared OAuth engine
  (PKCE flow, callback server, token refresh) instead of cf's own implementation,
  while keeping cf's own OAuth identity (client ID and consent pages). Notable
  changes:

  - Tokens are now stored as JSONC in cf's XDG-compliant config directory (e.g.
    `~/.config/.cf/auth.jsonc`) instead of `~/.cf/config.toml`. You will need to
    run `cf auth login` once to re-authenticate.
  - `cf auth login --token <token>` has been removed. Set the
    `CLOUDFLARE_API_TOKEN` environment variable to authenticate with an API token.
  - The implicit fallback to Wrangler's stored OAuth token has been removed. Use
    `CLOUDFLARE_API_TOKEN` or `cf auth login`.

  Token resolution is now: `CLOUDFLARE_API_TOKEN` environment variable, then cf's
  stored OAuth token (refreshed if expired).

- 9205356: Delegate to a project-pinned cf install

  A globally-installed cf, run as a bare `cf` inside a project that pins its own copy, now re-execs that local copy and propagates its exit code (Wrangler 2 style), so collaborators and CI stay on the version a project pins. Explicit one-shot runs are honoured as-is and never delegate: `npx cf@<version>`, `npx <prerelease-url>`, and `pnpm dlx cf` run exactly the copy you asked for.

- d2a4762: Auto-provision bindings on `cf deploy`

  `cf deploy` now provisions missing resources (KV namespaces, D1 databases, R2
  buckets, AI Search and Agent Memory namespaces) before uploading, matching the
  autoprovisioning flow that moved into `@cloudflare/deploy-helpers`. When a
  binding lacks an ID, cf connects it to an existing resource or creates a new one
  (prompting interactively, or using a generated name in non-interactive/CI runs).

  cf never reads or writes your source Worker config, so provisioned resource IDs
  are not written back — future deploys reuse the resources via inherited
  bindings instead.

- 8f464ea: Add `cf deploy` for prebuilt Cloudflare build output

  `cf deploy` now reads a project from a prebuilt format matching the Cloudflare Build Output Specification and deploys it. The command also accepts a `--mode` flag, but it is currently parsed as a no-op for future mode-specific deployment behavior.

- 11ad38d: Drop client-side input "hardening"

  cf no longer pre-validates user input before sending it to the API:

  - **Path params / string positionals.** Generated commands previously
    ran `validateResourceId` / `validateStringInput` to reject `..`, URL
    operators (`?` `#` `%`), and control characters. These are gone.
  - **`--body` / flag-built bodies.** `parseBody` / `setNestedValue`
    previously rejected control characters at every depth, capped nesting,
    and blocked `__proto__` / `constructor` / `prototype` keys. These are
    gone too.
  - **`--dry-run` output** no longer includes the always-`"passed"`
    `validation` field.

  Rationale: cf is a client-side CLI driving the user's own credentials —
  there is no trust boundary, so "hardening" an id or body value guards
  nothing the user couldn't do by calling the API directly. Correct wire
  encoding is the SDK's job: path params are percent-encoded
  (`encodeURIComponent(...)`) and bodies are JSON-serialised (control
  bytes escape into valid JSON). The API is the authority on what a value
  may contain.

  Practical effect: values the old checks rejected (e.g. a body field
  containing `\r` or a NUL byte, an id containing `%`) now pass straight
  through to the API instead of erroring locally.

- b639242: Use a generic confirmation prompt for destructive commands without a
  forge-supplied message

  Plain DELETE commands now prompt with "This permanently deletes the
  resource. Continue?" instead of "Delete <noun> '<id>'? This cannot be
  undone." The command already names the resource, so the prompt no longer
  repeats it. Operations annotated with `x-forge-require-confirmation`
  still surface their bespoke message verbatim. This also retires the
  per-op noun derivation from the delete-confirm code path.

- eed8a30: Exit non-zero when a required positional argument is missing

  Running a leaf command without its required positional (e.g.
  `cf r2 buckets delete` with no bucket name) now fails with a usage error
  and a non-zero exit code, instead of printing the command's help and
  exiting 0. Invoking a command _group_ without a subcommand (e.g.
  `cf r2 buckets`) still shows that group's help and exits 0.

  Previously both cases produced yargs' "Not enough non-option arguments"
  message, which the top-level `.fail` handler treated as group help — so a
  genuine missing-argument mistake was silently swallowed (exit 0), a poor
  default for scripts and agents. Generated group shells now demand a
  subcommand with the distinct "Please specify a subcommand" message (the
  hand-written groups already did), letting the handler tell the two cases
  apart.

- b639242: Verb-only spinner and success labels

  Progress and success labels are now verb-only ("Creating" / "Created",
  "Deleting" / "Deleted", "Loading" / "Loaded", "Updating" / "Updated")
  rather than verb + resource noun ("Creating record"). The command the
  user just typed already names the resource, so the spinner no longer
  repeats it. Batch spinners read "Updating: batch 2/3". This retires the
  English-pluralisation heuristics (singularization, verb-segment walk-up)
  that previously derived the noun.

### Patch Changes

- 05c6d4d: Stop oneOf-variant flags from spuriously erroring with "mutually exclusive"

  Flags caught up in a forge-derived `.conflicts()` relationship no longer carry a
  yargs `default`. yargs applies defaults before it runs the conflicts check, so a
  defaulted variant flag (e.g. `cf ai run`'s image-task `guidance: 7.5`) was always
  seen as "present" and collided with its siblings — `cf ai run <model> --text foo`
  failed with "Arguments text and guidance are mutually exclusive". The API applies
  these spec defaults server-side anyway, so omitting them is correct.

  Temporary fix: this only stops the error. The broader `cf ai run` UX (per-model
  flags / discovery) is tracked separately.

- 3939c4c: Re-vendor `@cloudflare/workers-auth` and `@cloudflare/workers-utils` with injectable OAuth identity + token storage

  cf now consumes the upstream build where the OAuth flow's identity (client
  ID, consent pages, callback, storage) and the env-credential resolver are
  injectable, rather than relying on vendored-only behaviour. The global config
  directory is resolved via the new options-based
  `getGlobalConfigPath({ appName: "cf", useLegacyHomeDir: false })` instead of
  the deprecated `getGlobalWranglerConfigPath`. No user-facing behaviour change.

- a98fa88: Fix `cf deploy` asset upload failing with a 400 "Invalid Content-Type header"

  `@cloudflare/deploy-helpers` and `@cloudflare/workers-utils` pinned different
  undici versions, so the multipart `FormData` built by deploy-helpers was not
  `instanceof FormData` inside workers-utils' `fetch`. undici only serialises a
  body as `multipart/form-data` when it recognises its own `FormData` class, so
  the upload went out without the multipart boundary and the API rejected it.

  Pin a single undici version via a pnpm override so both packages share one
  module instance and the asset upload serialises correctly.

- a98fa88: Surface the real API error message when a deploy fails

  `cf deploy` errors thrown by the upload pipeline come from
  `@cloudflare/workers-utils`' `APIError` — a different class from the forge
  SDK's, whose actionable detail lives in `.notes` rather than the
  `.error.errors` envelope. `handleError` only recognised the forge SDK's
  `APIError`, so these fell through to the generic `Error` branch and printed
  only "A request to the Cloudflare API (…) failed." with no reason.

  `handleError` now renders the workers-utils `APIError` notes (plus status
  and code), turning an opaque deploy failure into an actionable one.

  Additionally, the deploy logger now implements `debugWithSanitization`, the
  channel workers-utils uses for request/response bodies. Without it, `DEBUG=1`
  showed the request/response envelope but never the body — hiding the API's
  own error text. Bodies are redacted by default (matching wrangler's
  `WRANGLER_LOG_SANITIZE`); set `WRANGLER_LOG_SANITIZE=false` to include them.

- 9fa0f66: Surface a friendly error for missing or empty `--file` arguments

  Generated commands that accept `--file <path>` (e.g. `cf vectorize
  insert --file vectors.ndjson`, R2 uploads, secrets bulk import) now
  report `Cannot read invalid or empty file: <path>` when the file is
  missing, unreadable, or zero bytes — instead of leaking a raw `node:fs`
  `ENOENT` stack trace (which also exposed the resolved absolute cwd path)
  or silently POSTing an empty body that the API rejects with an opaque
  HTTP 500.

  The check lives in a single `readFileForFlag` helper in the generator's
  `--file` codepath, so it applies uniformly to every generated
  `--file`-accepting command rather than per product.

- 6ec9ca6: Fix wire spelling of dotted query parameters

  Query parameters whose API name contains a dot — e.g. `name.exact`,
  `content.contains`, `comment.present`, `tag.absent` on
  `cf dns records list`, and the equivalents on audit-logs, custom
  hostnames, firewall access rules, zones, and zero-trust device lists —
  were sent under the wrong key. The CLI emitted the flag's camelCase
  spelling (`?nameExact=…`) instead of the dotted wire name
  (`?name.exact=…`), so the API silently ignored the filter.

  The generator now keys its query-param map by the flag's camelCase (the
  same spelling `argv` exposes) rather than the wire name's camelization,
  so the lookup resolves to the correct wire key. Underscore-spelled
  params (`per_page`, `tag_match`) were already correct and are
  unaffected.

- e3d98d9: Stop advertising universal options that aren't registered on the CLI

  The generated command catalogue (`_meta/commands.json`) mirrored forge's
  `UNIVERSAL_OPTIONS` onto every command, but the yargs builder never
  registers those options — so flags like `--fields` / `--ndjson` (which
  are reserved/unimplemented) were listed in the catalogue and shell/agent
  tooling even though `yargs.strict()` rejects them at runtime.

  `generator/metadata.ts` now only emits a universal option when it is
  actually wired into the builder (an allowlist that is empty today),
  keeping `commands.json` in sync with the real CLI surface. No change to
  any emitted command module.

- 6b7f446: Consume `@cloudflare/deploy-helpers` and `@cloudflare/workers-utils` from the npm registry instead of vendored tarballs

  Both packages are now published, so cf depends on them via npm version
  ranges (`deploy-helpers@^0.2.2`, `workers-utils@^0.24.0`) and the vendored
  tarballs are dropped. The published builds still ship esbuild's throwing
  `__require` Proxy, so the ESM `__require`-shim patches remain (retargeted to
  the new versions), and `pnpm.overrides` pins each to a single exact version
  so every transitive reference collapses onto the one patched copy. No
  user-facing behaviour change.

## 0.0.6

### Patch Changes

- 2eafc16: `cf` 0.0.6: shell completions overhaul, command-surface restructure, and metadata correctness fixes

  This release replaces the custom shell-completions stack with [`@bomb.sh/tab`](https://github.com/bombshell-dev/tab), restructures the command surface to track the underlying API hierarchy more closely, corrects the metadata sidecars consumed by MCP catalogues and agent tools, and bumps the minimum Node version.

  #### Breaking changes
  - **Minimum Node version is now 22.** Previously was 20. Running cf on Node 20 now prints a friendly error from `bin/cf` and exits before loading the bundle.
  - **Shell completions installation moves from `cf completions install` to `cf complete <shell>`.** Append the output of `cf complete bash` (or `zsh` / `fish` / `powershell`) to your shell rc file. The old `cf completions install` and `cf completions uninstall` subcommands have been removed, along with the `cf completions <bash|zsh|fish>` subcommands.
  - **Command surface restructured.** Some product groups have been added at the top level (`autorag`, `dispatch-namespaces`, `email-sending`, `smart-shield`, `workers-builds`); some that used to live inside other groups have been hoisted (`workflows` from `cf workers workflows`, `logs` from `cf accounts logs`, `google-tag-gateway` from `cf zones google-tag-gateway`); and a few have been removed entirely (`builds`, `memberships`, `workers-for-platforms` — its dispatch-namespaces commands now live under the new top-level `dispatch-namespaces` group). Within products, sub-command paths have been re-shaped to match the underlying API hierarchy more closely. Net effect: ~2,750 commands across 110+ products (slightly fewer than 0.0.5's ~2,790 due to renames and deduplication).

  #### What's new
  - **Shell completions via `@bomb.sh/tab`.** One install line per shell (`cf complete bash >> ~/.bashrc`). Completions cover commands, subcommands, and options.
  - **Universal `@<path>` file ingestion.** Any string-typed body flag accepts `--<flag> @path/to/file`. The leading `@` reads the file with the appropriate format (text, binary, base64, or JSON, depending on the field's overlay annotation). Bare values without `@` pass through unchanged.
  - **Interactive prompting for required fields.** When stdin is a TTY and a required field is missing, cf prompts: text fields get `clack.text`, fields whose OpenAPI spec marks them `x-sensitive: true` get `clack.password` (masked input), and enum fields get `clack.select` with the spec-allowed choices. Sensitivity is detected from the spec, not a name heuristic.
  - **Confirmation prompts for destructive operations.** All DELETE operations and non-DELETE operations explicitly marked destructive via `x-forge-require-confirmation` prompt before proceeding. `--force` / `-f` bypasses. Non-interactive runs emit a CI-friendly error.
  - **`cf complete`, `cf schema`, `cf agent-context`, `cf tools`** hand-written commands for shell completions, raw OpenAPI schema dumping, agent-context bundling, and MCP tool definitions.
  - **`--local` flag** for routing eligible commands through a local Miniflare session via `--local-endpoint`. Phase 1; auto-discovery is forthcoming.
  - **Fast startup.** Every product registers as a lazy yargs shell via `lazyCommand`; only the modules a command actually touches load into memory.
  - **`cf auth login --token`, `cf auth logout`, `cf auth whoami`** for token-based and OAuth authentication, with Wrangler OAuth token fallback (read from `~/.wrangler/config/default.toml`).
  - **Helpful Node-version error.** Pre-22 Node now prints an actionable message from `bin/cf` before any runtime imports try to load.

  #### Fixes
  - **Metadata correctness sweep.** `commands.json` and `agent-context.json` now correctly carry positional arguments, enum choices, container path params, and overlay-driven defaults that were previously silently dropped — roughly 1,500 commands have updated argument or option metadata. Closes the latent drift between the cf CLI's runtime behaviour and the metadata sidecars consumed by MCP catalogues, agent contexts, and shell-completion tooling.
  - **No more fabricated `default: false` on optional booleans.** Spec-silent optional boolean body fields no longer leak a default value into the metadata.

  #### Notes
  - Output is JSON. JSON payloads go to stdout; status messages (spinners, success markers, error boxes) go to stderr. No `--format` / `--ndjson` flag — pipe through `jq -c '.[]'` for newline-delimited output.
  - Account ID and API token are resolved from environment variables (`CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`) and stored credentials only — there are no `--account-id` or `--api-token` flags.
