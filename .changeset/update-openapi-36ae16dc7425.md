---
"cf": major
---

Update the generated command surface for Cloudflare API schemas revision `36ae16dc7425133a65d41b798858ccdee7e5426f`

This revision removes `cf mesh nodes configurations update`. Use `cf mesh nodes configurations replace` instead; it calls the same API endpoint and also accepts `--nat-mode`.

`cf tunnels list` now lists only Cloudflare Tunnels and no longer accepts `--tun-types`. Switch existing scripts to `cf tunnels list-all` to preserve the previous account-wide listing or to keep using `--tun-types`.
