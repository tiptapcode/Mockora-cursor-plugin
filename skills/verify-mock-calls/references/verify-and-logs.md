# verify_calls, get_logs and list_unmatched_requests

## verify_calls (`traffic`)

| Argument | Type | Notes |
|----------|------|-------|
| `environmentId` | string | required |
| `method` | string | e.g. `POST` |
| `path` | string | exact path, no query |
| `pathRegex` | string | RE2 over the path (instead of `path`) |
| `query` | `{ name: value }` | all must match |
| `headers` | `{ name: value \| true \| false }` | `true` = sent, `false` = not sent |
| `body` | `{ equals }` or `{ contains }` or `{ jsonPath, jsonPathEquals? }` | exactly one kind |
| `since`, `until` | ISO time or epoch ms | time window |
| `matchedBy` | `route`, `cassette`, `miss`, `proxy` | how the request was handled |
| `idempotentReplay` | boolean | only idempotent replays (or exclude them) |
| `count` | number or `{ exactly \| atLeast \| atMost }` | expected count |
| `epoch` | string | from a previous call; mismatch → `journal_epoch_changed` |
| `allowRestored` | boolean | only with `atLeast`: count entries restored after failover |
| `limit` | integer | max matches returned |

Result: `ok`, `actualCount`, `indeterminateCount` (entries whose truncated body could not be
checked), `matches`, `nearMisses` (each with its `entry` and what differed), `epoch`, `source`
(`live` or `restored`) and `expected`.
Errors: `invalid_verify_request` (bad pattern, e.g. two body kinds), `validation_failed`
(unknown keys), `validation_failed` with reason `redacted_literal_not_allowed` (a
`[REDACTED]` or `[redacted]` value in `headers` or `query`), `forbidden_scope` (secret header value without `write`),
`rate_limited` (wait `details.retryAfter` seconds).

## get_logs (`read`)

`environmentId`, `limit` (1–200), `cursor`, `method`, `statusCode`, `pathContains`,
`matched` (`route`, `cassette_hit`, `cassette_miss`, `cassette_record`, `proxy`, `unhandled`),
`includeBodies` (default true; redacted 2 KB previews). Newest first.

Replay misses are currently logged as `matched: "cassette_hit"` with status 404, so
`matched: "cassette_miss"` returns nothing. Count misses with `list_unmatched_requests`
`matchedBy: "miss"` (or `verify_calls` `matchedBy: "miss"`), and count hits as `cassette_hit` rows
with a status other than 404.

## list_unmatched_requests (`traffic`)

`environmentId`, `limit` (default 50; above 200 is clamped to 200), `matchedBy`, `cursor`
(opaque `nextCursor` from the previous page). Newest page first. Entries are redacted, capped at
2 KB per field, inside `untrustedContent`.

## Writing assertions in a test

Call the Mockora API from the test after the client runs, or ask the agent to run
`verify_calls` after the test. Pattern for "called once with this body":

```json
{ "environmentId": "env_1", "method": "PUT", "pathRegex": "^/carts/[^/]+$",
  "body": { "contains": "\"sku\":\"ABC-1\"" }, "count": 1, "since": "2026-11-29T00:00:00Z" }
```

"Never called":

```json
{ "environmentId": "env_1", "method": "DELETE", "path": "/users/42", "count": 0 }
```
