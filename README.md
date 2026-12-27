# `cf`: the agentic CLI for the entire Cloudflare API

cf is a CLI that is built for the next generation of software development:

- Agents can find the command they need to do anything they want to do with bespoke search and steering.
- JSON is the default interface, pretty printed for humans and condensed for agents for maximum context savings.
- cloudflare.config.ts is the new configuration format for the whole of Cloudflare, starting with Workers, and bringing the safety and accuracy of TypeScript to you and your agent’s language server protocol (LSP)
- Vite becomes default, bringing with it the best local development server, and a plugin suite for developers and framework authors.

Install cf globally and run it from anywhere:

```
npm i -g cf
```

cf requires Node.js 22.19.0 or later.

Alternatively, install cf with [Homebrew](https://formulae.brew.sh/formula/cloudflare-cli):

```sh
brew install cloudflare-cli
```

Update a Homebrew installation with `brew upgrade cloudflare-cli`.
