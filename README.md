# Mockora Cursor Plugin

Mock, record, replay and verify HTTP APIs from Cursor.

The Mockora plugin connects Cursor to [Mockora](https://github.com/tiptapcode/Mockora)
(desktop app or self-hosted server) through the `@mockora/mcp` MCP server. Agents can
build mock environments, record real traffic and replay it offline, inspect logs, and
verify that your code made the calls it should.

---

## What's included

| Component | File | Purpose |
|-----------|------|---------|
| MCP server | `mcp.json` | Runs `npx -y @mockora/mcp@^1` (stdio) against your Mockora |
| Rule | `rules/mockora-safety.mdc` | Untrusted data, version checks, confirm before destructive or traffic tools |
| Skill | `skills/mock-from-openapi/` | Build a mock environment from an OpenAPI file or description |
| Skill | `skills/record-then-replay/` | Record a real API into a cassette, then replay it offline |
| Skill | `skills/debug-unmatched-request/` | Find out why a request got no route or a cassette miss |
| Agent | `agents/mock-api-builder.md` | Sets up a running mock end to end |
| Command | `commands/inspect-mock-traffic.md` | Summarize recent traffic and misses |
| Command | `commands/verify-calls.md` | Check a client made the expected calls |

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

**Mockora server:** `MOCKORA_TOKEN` is required. Create a token in Studio → **API tokens**,
export it with an `https` `MOCKORA_API_URL` in your shell profile, add an `env` block to your
own `~/.cursor/mcp.json` and restart Cursor. Configuration comes from environment variables
only; never paste a token into `mcp.json` or commit it.

```bash
# ~/.zshrc or ~/.bashrc
export MOCKORA_API_URL="https://mockora.example.com"
export MOCKORA_TOKEN="<paste the token from Studio>"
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

Token scopes (capped at your role; expire after 30 days by default):

| Scope | Allows |
|-------|--------|
| `read` | Environments, routes, logs, cassette summaries |
| `write` | Create and edit environments, routes, folders; start and stop mocks |
| `traffic` | Record/replay mode, upstream target, env token rotation, verify and journal |
| `destructive` | Deletes and resets (each call also needs `confirm: true`) |

Start with `read` and add scopes only as needed.

---

## Available MCP tools

**Read** (`read`)
- `get_status`: API mode, version, token scopes
- `list_environments`, `get_environment`: environments with mock URL, state and version
- `list_routes`, `get_route`: routes, responses and rules
- `get_logs`: recent requests (redacted previews)
- `get_cassette_summary`, `list_cassette_interactions`: recorded traffic
- `export_environment`: environment JSON with secrets stripped

**Write** (`write`)
- `create_environment`, `update_environment`, `import_environment`
- `create_route`, `update_route`, `add_response`, `update_response`
- `create_folder`, `rename_folder`, `reorder_folders`
- `start_mock`, `stop_mock`, `restart_mock`, `reset_replay_session`

**Traffic** (`traffic`)
- `set_traffic_mode`: mock, record or replay
- `set_cassette_target`: upstream URL for recording (egress allow-list applies)
- `rotate_env_token`: new `/m` gateway token, shown once
- `verify_calls`: count matching calls, with near-misses
- `list_unmatched_requests`, `get_scenario_state`

**Destructive** (`destructive` + `confirm: true`)
- `delete_environment`, `delete_route`, `delete_folder`
- `clear_cassette`, `replace_cassette`
- `reset_scenarios`, `reset_request_journal`

Resources: `mockora://environments/{id}` and `mockora://environments/{id}/openapi`.
Prompts: `mock-this-api`, `record-then-replay`, `debug-unmatched-request`.

---

## Usage examples

### Mock an API from its spec

> "Create a Mockora environment from `openapi.yaml` and start it."

The **mock-from-openapi** skill creates folders per tag, a route per operation, starts
the mock and returns the URL with curl examples.

### Record a real API, then replay it in tests

> "Record calls to https://api.example.com while I run the tests, then switch to replay."

The **record-then-replay** skill sets the target (after you confirm), records, shows what
was captured, then switches to replay.

### Check your client made the right calls

> "Verify POST /orders was called exactly once with `currency: USD`."

`verify_calls` returns `ok`, the actual count and any near-misses with the fields that differed.

---

## Links

- [Mockora](https://github.com/tiptapcode/Mockora)
- [`@mockora/mcp` source](https://github.com/tiptapcode/Mockora/tree/main/packages/mcp)

## License

[MIT](./LICENSE)
