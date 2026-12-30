---
"cf": patch
---

Do not send a write again after a redirect

A write that got a 301, 302, 303, 307 or 308 was followed by the HTTP client, so the request went out a second time at the redirect target and a 200 from there made the command exit 0. Writes now stop at the first redirect and fail with its status, so the original effect can be checked before it is retried. Reads still follow redirects.
