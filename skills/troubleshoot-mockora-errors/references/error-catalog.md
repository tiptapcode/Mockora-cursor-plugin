# Mockora error catalog

## `details.reason` values

Configuration reasons (`config_placeholder`, `token_missing`, `token_file_insecure`,
`token_file_invalid`, `invalid_api_url`, `insecure_api_url`, `legacy_key_not_supported`) are
covered by the mockora-setup skill.

| Reason | Where | Meaning / fix |
|--------|-------|---------------|
| `tokens_require_server_mode` | API 409 | Personal tokens exist only on a Mockora server |
| `sharing_requires_server_mode` | API 409 | Sharing and invitations need a server with sign-in |
| `lease_held` | API 409 | Another instance owns the running environment; it keeps serving |
| `journal_epoch_changed` | API 409 | Journal restarted (failover or restart) |
| `mock_not_running` | API 409 | Start the mock |
| `rotate_in_studio` | `rotate_env_token` (MCP, no API call) | Env tokens are rotated in Studio: open the environment's Settings tab, go to the Cassette row, and click Rotate env token. The new token is shown once in a notice. Nothing changed; the current token still works. Tell the user |
| `redacted_literal_not_allowed` | `verify_calls` 400 | A `[REDACTED]` / `[redacted]` marker used as a header or query matcher; use `true` / `false` presence instead |
| `redacted_value` | `replace_cassette` 400 | The cassette holds redaction markers (a redacted export); only an admin session's unredacted export can be uploaded |
| `import_too_large` | OpenAPI import 400 | Spec too big or too deeply nested for the import budget; split it or import fewer paths |
| `invalid_spec` | OpenAPI import 400 | Not valid OpenAPI / Swagger (bad JSON or YAML, empty source); fix the document |
| `invalid_header` | route save 400 | Header name with spaces or invalid characters, or a value with CR/LF; fix the row |
| `role_exceeds_inviter` | API 403 | You can't grant a role above your own |
| `share_cannot_invite` | API 403 | An editor role that comes from a share can't invite |
| `sign_in_required` | accept 401 | Sign in, then open the invitation link again |
| `email_mismatch` | accept 403 | Signed in with a different address than the one invited |
| `email_unverified` | accept 403 | The sign-in provider hasn't verified the email |
| `inviter_inactive` | accept 403 | The inviter was disabled or can no longer invite; ask for a new invitation |
| `invitation_invalid` | accept 404 | Unknown or mistyped link |
| `invitation_used` | accept 409 | Already accepted |
| `invitation_revoked` / `invitation_expired` | accept 410 | Revoked or expired; ask for a new invitation |
| `invitation_closed` | resend/revoke 409 | The invitation is no longer open |
| `failover_in_progress` | API / `/m` 503 | Retry after `Retry-After` (2 s) |
| `egress_denied` | API / `/m` 403 | Host not allow-listed, or private/metadata address |
| `upstream_body_too_large` | `/m` 502 | Recorded body over 5 MB; not stored |
| `rate_limited` | API 429 | Wait `retryAfter` seconds |

## Responses from a running mock

| Response | Meaning |
|----------|---------|
| 404, `X-Mockora-Cassette: miss`, `failedChecks` | Replay miss (see debug-unmatched-request). The log currently records it as `cassette_hit` with status 404; count misses with `matchedBy: "miss"` |
| 500 with a script error message | A script response with a syntax error (saved without compiling) |
| 404, no cassette header | No route matched in `mock` mode |
| 401 "Environment token required" | Server-mode record/replay without `X-Mockora-Env-Token`, on `/m` **or** the direct mock URL; the user rotates in Studio (environment Settings tab, Cassette row, Rotate env token) and the new token is shown once in a notice |
| 503 + `Retry-After: 2` | Failover; the gateway never retries itself, so a POST is never sent twice |
| 422 on a repeated `Idempotency-Key` | Same key, different body, within a replay session |
| `X-Mockora-Cassette: skipped` | Forwarded but not stored (cap, concurrent clear/replace, write error) |

## Retry policy for agents

- Safe to retry after the given delay: `rate_limited` (wait `retryAfter`, then continue),
  `failover_in_progress`,
  `version_conflict` (after re-reading), `api_unreachable` (after the user starts Mockora).
- Never retry automatically: `forbidden_scope`, `unauthorized`, `egress_denied`,
  `confirm_required`, `validation_failed` (fix first), destructive calls.
