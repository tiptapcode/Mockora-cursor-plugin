---
name: edit-mock-routes
description: >-
  Create or change routes and responses in an existing Mockora environment:
  status codes, JSON/XML/YAML/HTML/text bodies, response headers, delays and
  latency, rule-based variants, sequences and scenarios, script, SSE and
  forward-mutate responses. Use when the user asks to "add an endpoint", "make
  this route return 500", "add a 2 second delay", "set a header", "return a
  different body when…", "simulate a timeout", or "stream events" on a mock.
  For building a whole mock from a spec, use mock-from-openapi.
---

# Edit mock routes and responses

**Read before you write: every write needs the environment's current `version` as `expectedVersion`.**

## Workflow

1. `list_environments` → pick the environment. `list_routes` (optionally `folderId`) → find the
   route. `get_route` → see its responses, rules and ids. Note `version` from
   `get_environment` or the last write.
2. Pick the tool:

   | Change | Tool |
   |--------|------|
   | New endpoint | `create_route` (`method`, `path`, `responses`) |
   | Method, path, folder, label, enabled, response mode | `update_route` |
   | Add a variant (error, edge case) | `add_response` (`response`, `makeDefault?`) |
   | Change one variant (status, body, headers, delay, rules) | `update_response` (`responseId`, `patch`) |
   | Make a variant the default | `update_response` with `makeDefault: true` |
   | Headers on every response of the environment | `update_environment` `headers` |
   | Delay for the whole environment | `update_environment` `latencyMs` |

3. Send only the fields you change. `update_route` with `responses` **replaces the whole list**;
   prefer `add_response` / `update_response`.
4. Each write returns the new version; use it for the next write. Route edits apply to a running
   mock; changing the port, host or TLS restarts it and starts a new replay session.

Response modes, scripts, SSE, sequences and scenarios: [references/response-modes.md](references/response-modes.md).
Copy-paste argument examples: [references/examples.md](references/examples.md).

## Example: add a slow 503 variant

```json
{ "environmentId": "env_1", "routeId": "rt_pay", "expectedVersion": 12,
  "response": { "label": "Gateway down", "statusCode": 503, "latencyMs": 2000,
    "headers": [{ "key": "Content-Type", "value": "application/json" },
                { "key": "Retry-After", "value": "2" }],
    "body": { "error": "upstream_unavailable" },
    "rules": [{ "target": "header", "modifier": "X-Fail", "operator": "equals", "value": "503" }] } }
```

## Gotchas

- **Body format follows `Content-Type`.** Set the header (`application/json`, `application/xml`,
  `application/yaml`, `text/html`, `application/javascript`, `text/plain`); Studio's body-format
  picker reads it, and the runtime serves the body bytes as stored. A JSON object `body` is
  stringified for you; send XML or YAML as a string.
- **Headers are `{ key, value }` rows and all are sent.** Studio can keep unchecked header rows;
  sending a `headers` array replaces the stored list, so leave `headers` out unless you are
  changing them.
- **Never write `[redacted]` back.** Reads show secret header values as `[redacted]`; writing that
  string fails with `validation_failed`. Leave the field out to keep the stored value.
- `mode: "script"` and `mode: "forward-mutate"` drop the static status, headers and body.
- Path params use Express syntax: `/orders/:id`. Methods: GET, POST, PUT, PATCH, DELETE, HEAD,
  OPTIONS, WS.
- Deleting a route or folder is destructive: ask first, then `delete_route` / `delete_folder` with
  `confirm: true` (a folder delete keeps its routes as ungrouped).

## Verify

1. `get_route` shows the change and the expected default.
2. curl the mock URL (and the rule trigger, e.g. `-H 'X-Fail: 503'`) and show status, the headers
   you set and the timing.
