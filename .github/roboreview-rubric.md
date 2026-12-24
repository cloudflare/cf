# Review rubric for cf

Review for defects introduced or exposed by the PR, not for every possible improvement. For each finding, identify the changed line, the reachable condition, and the concrete bad outcome or documented repository invariant it violates. Trace callers and alternate paths before posting. Skip style, naming preferences, unsubstantiated edge cases, and unrelated pre-existing issues. Use a GitHub suggestion only when a small inline edit is the right fix; otherwise explain where the fix belongs.

Apply the checks relevant to the diff:

- **Generator and API contract:** Trace the pinned OpenAPI/Forge inputs through the emitter to the command, metadata, and runtime. Inspect affected generated output for contract changes and missing regeneration, but report repeated drift once at its source. Never suggest hand-editing `_generated/` or patching the installed Forge package. Keep product logic out of generic runtime code and preserve lazy command loading and the shared API request path.
- **CLI behavior:** Check argument and flag wiring, output on stdout versus diagnostics on stderr, exit codes, and non-interactive behavior when those paths change. For process and config changes, check Windows quoting and paths, config and environment precedence, and compatibility between global and locally pinned cf versions where relevant.
- **Wrangler parity:** Verify the expected behavior against the relevant contract or tests. Treat intentional cf differences (such as JSON-first output or ID-first input) as design choices, not bugs. Use the Wrangler parity guidance in `packages/cli/AGENTS.md` to identify the owning layer.
- **Security:** Check changed trust boundaries for secret exposure, unsafe input handling, unexpected destructive actions, and excessive permissions. Describe the impact without including secret values.
- **Tests:** For a bug fix, check whether its focused regression test fails without the fix when practical in an isolated, unprivileged environment. Otherwise inspect whether the assertions exercise the changed path and distinguish code inspection from executed checks. Flag gaps that hide a concrete risk; regeneration-only churn does not need a new test.

If missing context, permissions, or time prevent a reliable verdict, say what is incomplete rather than reporting a clean review.
