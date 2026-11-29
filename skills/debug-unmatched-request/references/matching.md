# How Mockora picks a response

Order for every request to a running environment:

1. **Routes** (method + Express path, under `endpointPrefix`). Disabled routes are skipped.
2. Within a route, by `responseMode`:
   - `rules`: first enabled response whose rules match; else the default (`isDefault`); else the
     first response without rules; else the first enabled.
   - `sequential`: next in order; at the end `loop`, `stick-on-last` or `404`.
   - `random`: random enabled response (seeded by `randomSeed`).
   - Scenarios further restrict responses to those whose `requiredState` matches.
3. **No route matched**, by environment traffic mode: `mock` → proxy if configured, else 404;
   `record` → forward to the target and store; `replay` → answer from the cassette.

## Rule evaluation

| `target` | Compared value |
|----------|----------------|
| `path` | Whole request path (modifier ignored) |
| `method` | HTTP method |
| `query` | `query[modifier]` |
| `header` | header named `modifier` |
| `cookie` | cookie named `modifier` |
| `body` | `body[modifier]` (top-level field only); empty modifier = the whole body |

Comparisons are on the string form: `equals`, `not_equals`, `contains`, `regex`, `null`,
`empty`; `invert` flips the result. Multiple rules use `rulesOperator` (`AND` or `OR`).

Common mistakes:

- A rule on `body` with `modifier: "customer.id"`: nested paths are not supported; match the
  top-level field or use a `contains` on the whole body.
- A number in the body: `equals` compares strings, so `"value": "42"` matches `42`.
- A rule on `path` with `modifier: "id"`: the modifier is ignored and the value is compared with
  the full path. Use `regex`, e.g. `/users/42$`.

## Cassette miss checks

`failedChecks` in the 404 body lists the first check that failed for the closest recordings:
`method`, `path` (normalized query included), `body_hash`, `state_required` (strict mode) or
`occurrences_exhausted` (all matching recordings already used in this session).

## Worked case

Client: `POST /v1/payments` → 404, `matched: "unhandled"`.

1. `get_environment`: `endpointPrefix` is `/api/v1`.
2. `list_routes`: route `POST /payments` exists and is enabled, so the mock serves
   `POST /api/v1/payments`.
3. `verify_calls` with `pathRegex: "payments$"` finds the call at `/v1/payments`: the client's base
   URL is missing `/api`.
4. Smallest fix: the client's base URL becomes `<mock url>/api/v1`. No Mockora change.

Contrast: if `endpointPrefix` reads `api/v1` (no leading slash) and even `POST /api/v1/payments`
returns 404, the prefix is the bug on an older Mockora: `update_environment`
`endpointPrefix: "/api/v1"`, then curl again.
