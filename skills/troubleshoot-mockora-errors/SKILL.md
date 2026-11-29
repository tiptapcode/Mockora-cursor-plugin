---
name: troubleshoot-mockora-errors
description: >-
  Explain and recover from errors returned by Mockora MCP tools, the Mockora
  API or a running mock: forbidden_scope (403), version_conflict (412),
  conflicts (409 such as journal_epoch_changed, lease_held,
  tokens_require_server_mode), egress_denied, rate_limited (429 with
  Retry-After), failover_in_progress (503 with Retry-After), validation_failed
  reasons (redacted_literal_not_allowed, import_too_large, invalid_header),
  confirm_required, invitation errors. Use when a Mockora tool call fails after
  setup, the user pastes a Mockora error, or asks "what does this Mockora error
  mean". For connection and token configuration, use mockora-setup.
---

# Troubleshoot Mockora errors

**Every tool error has one shape: `{ "error": { "code", "message", "details" } }`. Read `code`,
then `details.reason`, `details.status` and `details.retryAfter`. Never work around a permission
error with another tool.**

## Workflow

1. Take `code` (and `details.reason` when present) and find it in the table.
2. Do the one next action listed. Retry only where the table says so, and only once, after
   `details.retryAfter` seconds when given.
3. If the error persists, report the code, message and the action you took; don't loop.

| Code (HTTP) | Meaning | Next action |
|-------------|---------|-------------|
| `unauthorized` (401) | Token missing, expired, revoked, or the user was disabled | Hand over to mockora-setup (the user creates a new token) |
| `forbidden_scope` (403) | Token lacks the scope, or the creator's role no longer allows it | Tell the user which scope or role is needed; don't try another tool |
| `confirm_required` (400) | Destructive tool without `confirm: true`; nothing was sent | Ask the user; only then retry with `confirm: true` |
| `version_conflict` (412) | Environment changed since you read it (`details.currentVersion`) | `get_environment`, re-apply the change on fresh data, retry once |
| `validation_failed` (400/413/422) | Bad or missing arguments (including a missing `expectedVersion`), unknown keys, a marker where none is allowed, body too large | Fix what `details.issues` or `details.reason` names; never drop a redacted row or invent a secret to get past it |
| `not_found` (404) | Wrong id, or the resource was deleted | `list_environments` / `list_routes` and use a real id |
| `egress_denied` (403) | Upstream host is off the workspace allow-list or private | Ask the user to allow-list the host in Studio |
| `rate_limited` (429) | Over 60 token writes per 60 s, or too many `verify_calls`, `list_unmatched_requests` or invites | Wait `details.retryAfter` s (the `Retry-After` value), then continue; batch writes |
| `failover_in_progress` (503) | Another instance is taking over the environment (`Retry-After: 2`) | Wait the given seconds, retry once |
| `journal_epoch_changed` (409) | Mock restarted or failed over; the journal restarted | Re-run the client, verify again without the old `epoch` |
| `mock_not_running` (409) | The environment is stopped | `start_mock` |
| `invalid_verify_request` (400) | Bad `verify_calls` pattern | Fix the pattern (one body matcher kind) |
| `conflict` (409) | Other conflicts; see `details.reason` | See [references/error-catalog.md](references/error-catalog.md) |
| `api_unreachable`, `api_version_unsupported` | Connection or config problem | Hand over to mockora-setup |
| `api_error` | Anything else | Report status and message |

All `details.reason` values (sharing, import, verify, cassette) and responses from a running mock:
[references/error-catalog.md](references/error-catalog.md).

## Gotchas

- 401 from the **mock** (`/m/...`) is different from 401 from a **tool**: the mock wants
  `X-Mockora-Env-Token` in server mode; the tool wants a valid personal token.
- A 404 from a mock with `X-Mockora-Cassette: miss` is a replay miss, not a missing route: use
  debug-unmatched-request.
- `forbidden_scope` after it used to work: the creator's role was lowered, or an admin set it.
  Effective scope = token scopes ∩ current role.
- Never print a token value while debugging. Say which variable is set, not what it contains.
- `version_required` (428) can't come from the MCP tools: they require `expectedVersion`, so a
  missing one is `validation_failed`.

## Verify

Re-run the original tool call once after the fix and show it succeeding, or report the remaining
error verbatim (code and message only).
