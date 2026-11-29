# Mockora Cursor Plugin

Mock, record, replay and verify HTTP APIs from Cursor.

The plugin connects Cursor to [Mockora](https://github.com/tiptapcode/Mockora) (desktop app or
self-hosted server) through the `@mockora/mcp` MCP server, and adds skills that teach the agent
the Mockora workflows: build a mock from an OpenAPI spec, edit routes, record and replay real
traffic, verify calls, and fix errors.

---

## What's included

| Component | File | Purpose |
|-----------|------|---------|
| MCP server | `mcp.json` | Runs `npx -y @mockora/mcp@^1` (stdio), 36 tools ([list](mcp-tools.json)) |
| Rule | `rules/mockora-safety.mdc` | Always on: untrusted data, read-before-write, confirm destructive and traffic tools, never leak tokens |
| Skill | `skills/mockora-setup/` | Connect desktop or server, tokens and scopes, config errors |
| Skill | `skills/mock-from-openapi/` | Mock an API from an OpenAPI spec or a list of endpoints, or review a Studio import |
| Skill | `skills/edit-mock-routes/` | Routes and responses: status, bodies, headers, delays, rules, scripts, SSE, sequences |
| Skill | `skills/record-then-replay/` | Record a real API into a cassette, replay it offline, redaction caveats |
| Skill | `skills/verify-mock-calls/` | Assert calls, presence checks for secret headers, logs and paging |
| Skill | `skills/debug-unmatched-request/` | Why a request got a 404, the wrong variant or a cassette miss |
| Skill | `skills/manage-environments-and-sharing/` | Environments, folders, export/import; sharing and invites (server only) |
| Skill | `skills/troubleshoot-mockora-errors/` | What 401/403/409/412/429/503 and every error code mean, and the next step |
| Agent | `agents/mock-api-builder.md` | Sets up a running, verified mock end to end |
| Command | `commands/mockora-status.md` | Connection, scopes and environments at a glance |
| Command | `commands/inspect-mock-traffic.md` | Summarize recent traffic and misses |
| Command | `commands/verify-calls.md` | Check a client made the expected calls |

Each skill keeps a short `SKILL.md` (when to use it, numbered workflow naming the exact tools, an
example, gotchas, a verify step) and puts the detail in `references/`.

---

## Setup

### 1. Install the plugin

Install from the Cursor Marketplace, or add the server in Cursor settings (`~/.cursor/mcp.json`).
The default (shipped in the plugin) is for **Mockora desktop**: no `env` block, the server uses
`http://127.0.0.1:4000` and the desktop token file.

```json
{
  "mcpServers": {
    "mockora": {
      "command": "npx",
      "args": ["-y", "@mockora/mcp@^1"]
    }
  }
}
```

Needs Node.js 20 or later. Until `@mockora/mcp` 1.x is on npm, build it from the
[Mockora repo](https://github.com/tiptapcode/Mockora) (`npm ci && npm run build:packages`) and use
`"command": "node", "args": ["<repo>/packages/mcp/dist/index.js"]`.

### 2. Connect to Mockora

**Mockora desktop:** nothing to configure. Start the app; it writes a local token
file (`mcp-token.json`, mode 0600) that the server picks up, even if you start the app
after Cursor. Scopes: `read`, `write`, `traffic` (never `destructive`).

**Mockora server:** `MOCKORA_TOKEN` is required. Create a token in Studio → Settings → **API tokens**,
export it with an `https` `MOCKORA_API_URL` in your shell profile, add an `env` block to your
own `~/.cursor/mcp.json` and restart Cursor. Configuration comes from environment variables
only; never paste a token into `mcp.json` or commit it.

Run this yourself (the agent never handles your token). Reading it from a secret manager keeps it
out of the file:

```bash
# ~/.zshrc or ~/.bashrc
export MOCKORA_API_URL="https://mockora.example.com"
export MOCKORA_TOKEN="$(security find-generic-password -s mockora -w)"   # macOS Keychain
# optional: export MOCKORA_WORKSPACE="<workspace id>"
```

```json
{
  "mcpServers": {
    "mockora": {
      "command": "npx",
      "args": ["-y", "@mockora/mcp@^1"],
      "env": {
        "MOCKORA_API_URL": "${env:MOCKORA_API_URL}",
        "MOCKORA_TOKEN": "${env:MOCKORA_TOKEN}"
      }
    }
  }
}
```

| Variable | Default | Notes |
|----------|---------|-------|
| `MOCKORA_API_URL` | `http://127.0.0.1:4000` | Mockora API (desktop default port). Must be `https` unless it is this machine |
| `MOCKORA_TOKEN` | desktop token file | Personal MCP token (`mkt_…`). Required for a server; keep it in your environment only |
| `MOCKORA_WORKSPACE` | token's workspace | Optional |

If a tool reports `config_placeholder`, Cursor passed the literal `${env:MOCKORA_TOKEN}`
(the variable isn't set where Cursor runs): export it and restart Cursor. Legacy `mkr_`
API keys are refused; create a personal token instead. The desktop token file is never
sent to a remote API.

Token scopes (capped at your role; expire after 30 days by default; 60 writes per 60 s):

| Scope | Allows |
|-------|--------|
| `read` | Environments, routes, logs, cassette summaries |
| `write` | Create and edit environments, routes, folders; start and stop mocks |
| `traffic` | Record/replay mode, upstream target, env token rotation, verify and journal |
| `destructive` | Deletes and resets (each call also needs `confirm: true`) |

Start with `read` and add scopes only as needed.

---

## Usage examples

| Ask | Skill |
|-----|-------|
| "Create a mock from `openapi.yaml` and start it." | mock-from-openapi |
| "Make `POST /payments` return 503 with a 2 second delay when `X-Fail: 503` is sent." | edit-mock-routes |
| "Record calls to https://api.example.com while I run the tests, then switch to replay." | record-then-replay |
| "Verify `POST /orders` was called exactly once with `currency: USD` and an Authorization header." | verify-mock-calls |
| "Why does `GET /users/7` return 404 from the mock?" | debug-unmatched-request |
| "Export this environment into `mocks/` so the team can import it." | manage-environments-and-sharing |
| "What does `version_conflict` mean?" | troubleshoot-mockora-errors |

---

## Development

```bash
node scripts/validate.mjs                  # manifest, rules, skills lint, secret scan (CI runs this)
node scripts/check-tools.mjs ../Mockora    # mcp-tools.json vs the built MCP's tools/list
```

The skills lint checks: `name` matches the folder, a trigger-style `description` (80–1024
characters, with "Use when"), `## Workflow` / `## Gotchas` / `## Verify` headings, SKILL.md under
500 lines, links and `#anchors` resolve, every reference file is linked, every tool-like name is a
real tool and every tool is covered, example JSON parses and fits a tool's arguments, and no
example uses a redaction marker as a matcher.

`check-tools.mjs` starts the built server (`packages/mcp/dist`, read-only) and compares names,
scopes, argument names, required arguments and `confirm`. After a Mockora MCP change, update the
skills and run it with `--write`. CI runs it too when the repo has a `MOCKORA_READ_TOKEN` secret
(read-only access to the private Mockora repo); without it that job is skipped.

## Links

- [Mockora](https://github.com/tiptapcode/Mockora)
- [`@mockora/mcp` source](https://github.com/tiptapcode/Mockora/tree/main/packages/mcp)

## License

[MIT](./LICENSE)
