# Mockora error catalog

## `details.reason` values

| Reason | Where | Meaning / fix |
|--------|-------|---------------|
| `config_placeholder` | config | `${env:…}` not expanded: export the variable, restart Cursor |
| `token_missing` | config | Desktop not running, or `MOCKORA_TOKEN` empty |
| `token_file_insecure` | config | Token file readable by others: `chmod 600` |
| `token_file_invalid` | config | Token file corrupt: restart desktop |
| `invalid_api_url` / `insecure_api_url` | config | Bad URL / plain http to a remote host |
| `legacy_key_not_supported` | config | `mkr_` key: create a personal token |
| `tokens_require_server_mode` | API 409 | Personal tokens exist only on a Mockora server |
| `sharing_requires_server_mode` | API 409 | Sharing and invitations need a server with sign-in |
| `lease_held` | API 409 | Another instance owns the running environment; it keeps serving |
| `journal_epoch_changed` | API 409 | Journal restarted (failover or restart) |
| `mock_not_running` | API 409 | Start the mock |
| `invitation_used` / `invitation_closed` | API 409 | Invitation already accepted, revoked or expired |
| `role_exceeds_inviter` | API 403 | You can't grant a role above your own |
| `failover_in_progress` | API / `/m` 503 | Retry after `Retry-After` (2 s) |
| `egress_denied` | API / `/m` 403 | Host not allow-listed, or private/metadata address |
| `upstream_body_too_large` | `/m` 502 | Recorded body over 5 MB; not stored |
| `rate_limited` | API 429 | Wait `retryAfter` seconds |

## Responses from a running mock

| Response | Meaning |
|----------|---------|
| 404, `X-Mockora-Cassette: miss`, `failedChecks` | Replay miss (see debug-unmatched-request) |
| 404, no cassette header | No route matched in `mock` mode |
| 401 "Environment token required" | Server-mode `/m` record/replay without `X-Mockora-Env-Token` |
| 503 + `Retry-After: 2` | Failover; the gateway never retries itself, so a POST is never sent twice |
| 422 on a repeated `Idempotency-Key` | Same key, different body, within a replay session |
| `X-Mockora-Cassette: skipped` | Forwarded but not stored (cap, concurrent clear/replace, write error) |

## Retry policy for agents

- Safe to retry once after the given delay: `rate_limited`, `failover_in_progress`,
  `version_conflict` (after re-reading), `api_unreachable` (after the user starts Mockora).
- Never retry automatically: `forbidden_scope`, `unauthorized`, `egress_denied`,
  `confirm_required`, `validation_failed` (fix first), destructive calls.
