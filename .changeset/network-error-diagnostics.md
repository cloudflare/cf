---
"cf": patch
---

Surface underlying causes and actionable hints for network and TLS failures

Network, DNS, and TLS failures previously rendered as a bare `fetch failed` (or `Envelope Error` on API client calls), hiding the underlying Node/undici error in `error.cause` even with `DEBUG=1`. Timed-out API requests also aborted with the string `"timeout"` instead of raising `ApiTimeoutError`.

`cf` now unwraps `error.cause` (including dual-stack `AggregateError`s) across both API client and raw `fetch` failures, prints the full cause chain under `DEBUG=1`, reports real timeout messages, and adds targeted hints for untrusted TLS certificates (such as Cloudflare Zero Trust / WARP with `NODE_USE_SYSTEM_CA=1`), DNS failures, timeouts, and proxy errors.
