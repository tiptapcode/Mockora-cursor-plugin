# Response modes and selection

## Response `mode`

| `mode` | Use for | Key fields |
|--------|---------|------------|
| `static` (default) | Fixed status, headers, body (templated) | `statusCode`, `headers`, `body`, `latencyMs` |
| `script` | Logic: compute the response from the request | `script.source` |
| `forward-mutate` | Call the real API, then change its answer (fault injection) | `forwardMutate.originBaseUrl`, `originPath?`, `forwardHeaders?`, `script.source`, `faults?` |
| `file` | Serve a file | `filePath` |
| `crud` | In-memory CRUD over a data bucket | `databucketId` (route `type: "crud"`) |
| `sse` | Server-sent events | `sse` |

### Script handler

```js
export default async function handler(event, context) {
  const { method, path, headers, query, body } = event;
  if (body?.amount > 1000) return { statusCode: 402, body: { error: 'limit' } };
  return { statusCode: 200, headers: { 'content-type': 'application/json' }, body: { ok: true } };
}
```

Pass it as `{ "mode": "script", "script": { "source": "<the code above>" } }`. The source is not
compiled on save: a syntax error or a missing `handler(event, context)` is stored and then answers
500 with the error message on every request. curl the route right after saving.

### Forward-mutate

`context.upstreamResponse` holds the real response (`statusCode`, `headers`, `body`). Return it
changed, or simulate faults with `faults: { delayMs, timeoutMs, dropConnection }` or
`await context.faults.timeout({ afterMs: 30000 })`. The origin host must be on the workspace egress
allow-list (`egress_denied` otherwise). Every call goes upstream; for offline tests use
record/replay instead.

### SSE

```json
{ "mode": "sse", "sse": { "source": "events", "afterLast": "close", "jitterMs": 0,
  "events": [ { "event": "status", "data": "{\"state\":\"queued\"}", "delayMs": 0 },
              { "event": "status", "data": "{\"state\":\"done\"}", "delayMs": 1500 } ] } }
```

`afterLast: "keep-open"` keeps the stream open with heartbeats; `dropAfter: n` cuts the
connection after n events (test reconnects). Limits: 1,000 events per stream, 10 minutes per
stream, 100 concurrent streams.

## Route `responseMode`

| `responseMode` | Behaviour |
|----------------|-----------|
| `rules` (default) | First enabled response whose rules match; else the default (`isDefault`); else the first without rules |
| `sequential` | Responses in order per call; `sequenceEnd`: `loop`, `stick-on-last` or `404` |
| `random` | Random enabled response; set `randomSeed` for reproducible runs |

## Scenarios (stateful flows)

`scenario: { name, requiredState?, newState? }` on a response: it is only eligible when the named
scenario is in `requiredState`, and moves it to `newState` when served (e.g. `cart` goes
`empty` → `has_items`). Read positions with `get_scenario_state` (`traffic` scope); reset with
`reset_scenarios` (destructive: ask, then `confirm: true`; `name` for one scenario).

## Delays

- Per response: `latencyMs`.
- Whole environment: `update_environment` `latencyMs` (applies to every response).
- Timeouts and dropped connections: forward-mutate `faults`, or SSE `dropAfter`.
