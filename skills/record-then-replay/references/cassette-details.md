# Cassette details

## Traffic modes (unmatched requests only)

| Mode | Unmatched request | Cassette |
|------|-------------------|----------|
| `mock` (default) | Environment proxy if enabled, else 404 | Not used |
| `record` | Forwarded to the target; response returned to the client | Each exchange appended |
| `replay` | Answered from the cassette; upstream never contacted | Read only |

Responses carry `X-Mockora-Cassette`: `recorded`, `skipped` (cap hit, cassette replaced or
cleared meanwhile, write failed), `not-recorded` (SSE), `hit`, `miss`.

## What is stored

- Method, path, normalized query (sorted; sensitive values redacted).
- Allow-listed request headers only: `content-type`, `accept`, `idempotency-key`, `user-agent`,
  `x-request-id`.
- Request body as an HMAC-SHA256 hash (per-org key), never the body.
- Response status, headers (`Set-Cookie` replaced) and body (binary as base64).

Limits: 10,000 entries and 50 MB per cassette, 5 MB per body. A body over 5 MB answers 502
`upstream_body_too_large` and is not stored. A full cassette still forwards but stops storing.

## Replay matching

- `occurrence` (default): lowest-numbered unused matching recording, so repeated calls replay in
  recorded order.
- `strict`: also requires the recorded state chain (calls in recorded order).
- Miss body: `{ "error", "failedChecks": [...] }` with `path`, `method`, `body_hash`,
  `state_required` or `occurrences_exhausted`.
- `Idempotency-Key` repeats in a session get the same response (`X-Idempotent-Replay: true`); a
  different body under the same key is 422.

## Sessions

A new session (all recordings available, idempotency cache cleared, new `X-Mockora-Session`)
starts on: `reset_replay_session`, any traffic mode change, `clear_cassette` /
`replace_cassette`, a restart caused by port/host/TLS changes, or failover to another instance.
Saving routes or folders does not reset the session.

## Server mode

- Record and replay need `X-Mockora-Env-Token` (separate from any upstream `Authorization` the
  client sends) on `/m/<environmentId>` and on the direct mock URL. Without it: 401 "Environment
  token required".
- Token hand-off: the user rotates the token in Studio (open the environment's Settings tab, go to
  the Cassette row, and click Rotate env token; the new token is shown once in a notice) and stores
  it in the test runner's secret store. The agent never asks for it, repeats it or writes it to a
  file. `rotate_env_token` makes no API call and always returns `rotate_in_studio`; nothing changes.
- Multi-instance: one instance owns a running environment. During failover (about 10–12 s) `/m`
  answers 503 with `Retry-After: 2` and reason `failover_in_progress`; the gateway never retries a
  request itself, so retry in the client after the delay.

## Record/replay vs forward-mutate

| | Record / replay | Forward-mutate |
|--|-----------------|----------------|
| Scope | Every unmatched request | One response of one route |
| Upstream at test time | Only while recording | Every call |
| Use | Deterministic offline tests | Fault injection against a live service |

## Editing a cassette

`list_cassette_interactions` with `includePreviews: true` shows redacted 2 KB body previews
(inside `untrustedContent`). Editing needs an unredacted export, which only an **admin Studio
session** gets: the admin exports, edits and uploads. Token and non-admin exports are redacted, and
uploading one with `replace_cassette` is refused with reason `redacted_value`. Never fill in
redacted values yourself. `replace_cassette` is destructive (`confirm: true`, validated and
size-capped; resets the session).
