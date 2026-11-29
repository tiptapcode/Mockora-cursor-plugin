---
name: record-then-replay
description: >-
  Record a real upstream API into a Mockora cassette, then replay it offline
  for deterministic tests: set the target, switch traffic mode to record or
  replay, check what was captured, reset replay sessions between runs, and
  understand what is redacted. Use when the user wants to "record the real
  API", "capture staging traffic", "replay recorded responses", "stop tests
  hitting the live service", "make tests deterministic", or sees cassette
  misses. Recording sends real traffic upstream, so it always starts with the
  user's confirmation.
---

# Record then replay

**Recording sends real requests to a real service. Confirm the target URL and intent with the user
before `set_cassette_target` or `set_traffic_mode`.**

## Workflow

1. `get_status`: needs `traffic` (and `write` to start the mock). `get_environment` → `version`,
   current `trafficMode`, whether it is running.
2. Ask: upstream base URL, which client or tests will drive it, and confirm real traffic is OK.
3. `set_traffic_mode` with `mode: "record"` and `targetBaseUrl` (or `set_cassette_target` first),
   plus `expectedVersion`. `egress_denied` = host not on the workspace allow-list: tell the user
   to allow it in Studio; you cannot change it.
4. `start_mock` (or `restart_mock`). Server mode: record and replay need the
   `X-Mockora-Env-Token` header on **both** the gateway (`/m/<environmentId>`) and the direct mock
   URL. The user copies the token from Studio (environment Settings → Access token) into their
   client or CI secret store; you never ask for it, see it or write it. If it must be replaced,
   tell the user to rotate it in Studio → Settings → Environment token (Studio shows the new one
   once; the old one stops working, so CI secrets need updating). `rotate_env_token` cannot do it:
   it always returns `rotate_in_studio` and changes nothing.
5. User runs the client against the mock URL. Then `get_cassette_summary` (count, size, session)
   and `list_cassette_interactions` (method, path, status, `used`) to confirm the capture.
6. Confirm, then `set_traffic_mode` `mode: "replay"`. Upstream is no longer contacted.
7. Between test runs, `reset_replay_session` so every recording is available again.

Matching, sessions, limits and what is stored: [references/cassette-details.md](references/cassette-details.md).

## Example: switch to replay

```json
{ "environmentId": "env_1", "expectedVersion": 21, "mode": "replay" }
```

## Gotchas

- **Matched routes always win.** Record and replay only apply to requests no route matches. To
  record an endpoint that has a route, disable the route (`update_route` `enabled: false`).
- **Redaction:** `Authorization`, `Cookie`, `Proxy-Authorization`, `X-Api-Key`,
  `X-Mockora-Env-Token` are never stored; `Set-Cookie` values become a placeholder; `token`,
  `api_key`, `access_token` query values are redacted. Request bodies are stored only as a per-org
  HMAC hash. Response bodies are stored, so they can still contain secrets: check before sharing
  or committing a cassette.
- Replay matches method + path + normalized query + body hash, one recording per call in order
  (`occurrence`). A fourth call to an endpoint recorded three times is a miss (404,
  `X-Mockora-Cassette: miss`), not an error in the app.
- SSE streams pass through while recording but are not recorded.
- `clear_cassette` and `replace_cassette` are destructive: ask every time, then `confirm: true`.

## Verify

1. `get_cassette_summary` shows the expected entry count.
2. In replay, run the client again. `list_unmatched_requests` with `matchedBy: "miss"` is empty
   (count misses this way: `get_logs` currently logs a miss as `cassette_hit` with status 404, so
   only `cassette_hit` rows with a non-404 status are hits). Misses: use debug-unmatched-request.
