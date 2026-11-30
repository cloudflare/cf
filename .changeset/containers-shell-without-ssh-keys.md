---
"cf": minor
---

Open container shells without SSH keys

`cf containers ssh` now opens a shell in the container instance without OpenSSH or `authorized_keys`. This works for Durable Object-managed Containers (`schedulingPolicy: "durable-object"`), except those in a jurisdiction or started before the new connection was available. Other Containers still connect with OpenSSH and their authorized keys. Commands after `--` run in the container, and `cf` exits with the command's exit code. A pseudo-terminal is allocated when stdin and stdout are terminals. Use `--tty` or `--no-tty` to change this.

Commands no longer run through a remote shell. To use shell syntax such as pipes, run `sh -c`:

```sh
cf containers ssh <ID> -- sh -c 'ls / | head'
```

OpenSSH `ProxyCommand` usage still works. A `ProxyCommand` that passes a command after `--` must add `--stdio`. The hidden OpenSSH options and the deprecated `--legacy-openssh` flag connect with OpenSSH and the container's authorized keys.
