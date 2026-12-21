---
"cf": minor
---

Stop sending default values for omitted API inputs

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
