---
name: mockora-setup
description: >-
  Connect Cursor to Mockora (desktop app or self-hosted server) through the
  @mockora/mcp server: check the connection, pick desktop or server config,
  create a personal token with the right scopes, and fix configuration errors
  (details.reason such as config_placeholder, token_missing, insecure_api_url).
  Use when the user is setting up the Mockora plugin, asks which token or
  scopes to use, the very first Mockora tool call fails, or asks whether
  Mockora tools are working. For errors from later tool calls, use
  troubleshoot-mockora-errors.
---

# Mockora setup

**Default: desktop needs no configuration. Tokens are user-only: never ask for, receive, echo or
write a token, never edit `mcp.json` or a shell profile (`~/.zshrc`, `~/.bashrc`) with one, and
never run `export MOCKORA_TOKEN` yourself. Show the user the command and let them run it.**

## Workflow

1. Call `get_status`. It returns the API mode (`desktop` or `server`), the version, the token's
   scopes and workspace. If it succeeds, setup is done: report mode, scopes and workspace.
2. If it fails, branch on `details.reason` (table below). Tell the user the fix; any step that
   touches a token or a shell profile is theirs to do (show the snippet from
   [references/config.md](references/config.md), marked "run this yourself"). Then the user
   restarts Cursor (MCP servers read their environment at start) and you call `get_status` again.
3. If a task needs a scope the token lacks, name the scope and where to get it (Studio → Settings →
   API tokens). Suggest the smallest set: `read`, then `write`, then `traffic`. Offer `destructive`
   only when the user asks for deletes or resets.

## Desktop or server

| | Mockora desktop | Mockora server |
|--|-----------------|----------------|
| Config | Plugin default: no `env` block | The **user** exports `MOCKORA_API_URL` (https) and `MOCKORA_TOKEN` and passes them with `${env:…}` in their own `~/.cursor/mcp.json` |
| Token | Desktop writes `mcp-token.json` (mode 0600) itself | Personal token `mkt_…` from Studio → Settings → API tokens, 30 days by default |
| Scopes | `read`, `write`, `traffic` (never `destructive`) | Chosen at creation, capped at the creator's current role |
| Transport rule | Token file is only ever sent to a loopback API | Non-loopback URLs must be `https` |

Config snippets and the variable table: [references/config.md](references/config.md).

## Errors on the first call

Config problems come back as `{ error: { code, message, details } }` before anything is sent to the
API. Read `details.reason` first:

| `details.reason` | Meaning | Fix |
|------------------|---------|-----|
| `config_placeholder` | Cursor passed the literal `${env:MOCKORA_TOKEN}` (or `MOCKORA_API_URL`) | Export the variable where Cursor runs, restart Cursor |
| `token_missing` | No token: desktop app not running, or `MOCKORA_TOKEN` empty on a server | Start the desktop app, or export the token |
| `token_file_insecure` | `mcp-token.json` is readable by other users | `chmod 600` the file, or restart the app to rewrite it |
| `token_file_invalid` | Token file is not valid JSON or has no token | Restart Mockora desktop to rewrite it |
| `invalid_api_url` | `MOCKORA_API_URL` is not an http(s) URL | Fix the URL |
| `insecure_api_url` | Plain `http` to a non-loopback host | Use `https://…` |
| `legacy_key_not_supported` | An old `mkr_` API key was used | Create a personal token in Studio → Settings → API tokens |

Other first-call codes: `unauthorized` (token expired or revoked: create a new one),
`api_unreachable` (nothing answers at the URL), `api_version_unsupported` (the URL is not a
Mockora API, or it is too old).

## Gotchas

- Personal tokens are server-mode only. Creating one against desktop gives 409
  `tokens_require_server_mode`; desktop uses its token file.
- Effective scope is the token's scopes intersected with the creator's **current** role. A role
  downgrade shrinks every token immediately; `forbidden_scope` then names what is missing.
- Disabling a user in Studio revokes their tokens, sessions and open streams on every instance.
- Health checks never send the token; a working `/api/health` does not prove the token is valid.
  Only `get_status` does.
- Each token gets 60 writes per 60 s (server default). Bulk builds can hit `rate_limited`: wait
  `details.retryAfter` seconds. Error meanings after setup: troubleshoot-mockora-errors.

## Verify

`get_status` succeeds and shows the expected mode and scopes. For server mode, also run
`list_environments` to prove the workspace is the one the user expects.
