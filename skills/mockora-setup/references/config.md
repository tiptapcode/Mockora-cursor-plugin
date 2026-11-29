# Mockora MCP configuration

## Desktop (plugin default)

```json
{
  "mcpServers": {
    "mockora": { "command": "npx", "args": ["-y", "@mockora/mcp@^1"] }
  }
}
```

The app writes `mcp-token.json` (mode 0600) in its data directory. The server refuses the file if
others can read it. If the app starts after Cursor, the next tool call picks the file up. After a
reinstall the file is rotated; the server re-reads it once on a 401.

## Server

```bash
# ~/.zshrc or ~/.bashrc (never in a repo)
export MOCKORA_API_URL="https://mockora.example.com"
export MOCKORA_TOKEN="<paste the token from Studio>"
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

## Variables

| Variable | Default | Notes |
|----------|---------|-------|
| `MOCKORA_API_URL` | `http://127.0.0.1:4000` | Must be `https` unless the host is loopback |
| `MOCKORA_TOKEN` | desktop token file | Required for a server. Environment only |
| `MOCKORA_TOKEN_FILE` | per-OS desktop path | Override the token file location |
| `MOCKORA_WORKSPACE` | token's workspace | Workspace for new environments |

Configuration is validated before any network call: an empty token, an unexpanded
`${env:MOCKORA_TOKEN}` or an `mkr_` key fails every tool call without contacting the API.

## Scopes

| Scope | Tools it unlocks |
|-------|------------------|
| `read` | `get_status`, `list_environments`, `get_environment`, `list_routes`, `get_route`, `get_logs`, `get_cassette_summary`, `list_cassette_interactions`, `export_environment` |
| `write` | `create_environment`, `update_environment`, `import_environment`, `create_route`, `update_route`, `add_response`, `update_response`, `create_folder`, `rename_folder`, `reorder_folders`, `start_mock`, `stop_mock`, `restart_mock`, `reset_replay_session` |
| `traffic` | `set_traffic_mode`, `set_cassette_target`, `rotate_env_token`, `verify_calls`, `list_unmatched_requests`, `get_scenario_state` |
| `destructive` | `delete_environment`, `delete_route`, `delete_folder`, `clear_cassette`, `replace_cassette`, `reset_scenarios`, `reset_request_journal` (each call also needs `confirm: true`) |

Rate limits (server mode, shared across instances): token writes, `verify_calls` and
`list_unmatched_requests` return `rate_limited` with `details.retryAfter` seconds.
