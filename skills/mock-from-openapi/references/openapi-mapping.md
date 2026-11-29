# OpenAPI → Mockora mapping

| OpenAPI | Mockora (`create_route` / `add_response`) |
|---------|-------------------------------------------|
| `servers[0].url` path part (`/api/v1`) | `create_environment.endpointPrefix` (`/api/v1`, leading slash) |
| tag | folder (`create_folder.name`) |
| operation `get /pets/{petId}` | `method: "GET"`, `path: "/pets/:petId"` |
| `summary` / `operationId` | `documentation` |
| lowest 2xx response | first response: `statusCode`, `isDefault: true` |
| `content` media type | `Content-Type` header on the response |
| `example` / `examples` | `body` (first example) |
| `schema` only | body built from the schema (see below) |
| 4xx / 5xx responses | extra entries in the same `create_route.responses`, with `rules`, not default |
| `headers` on a response | response `headers` array (`{ key, value }`) |
| `requestBody` example | quote in `documentation`; optionally a rule on `body` for a variant |

## Building a body from a schema

- `object`: include every `required` property; add optional ones when cheap.
- `string`: `format` drives the value: `uuid` → `{{uuid}}`, `email` → `{{faker 'email'}}`,
  `date-time` → `{{now}}`; `enum` → first value.
- `integer` / `number`: `minimum` or `{{int 1 100}}`; `boolean`: `true`.
- `array`: one or two items.
- `$ref`: resolve it; stop at depth 3 on recursive schemas.
- `oneOf` / `anyOf`: use the first option and note the others in `documentation`.

## Template helpers seen in Mockora bodies

`{{uuid}}`, `{{now}}`, `{{int 1 10}}`, `{{oneOf "a" "b"}}`, `{{faker "name"}}`,
`{{urlParam 'id'}}`, `{{queryParam "q"}}`, `{{header "X-Id"}}`, `{{bodyParam "name"}}`,
`{{data "users"}}`.

## Error variants with rules

Put them in the `responses` array of `create_route` (one write). To add one later, use
`add_response`:

```json
{ "environmentId": "env_1", "routeId": "rt_get_user", "expectedVersion": 7,
  "response": { "label": "Not found", "statusCode": 404,
    "headers": [{ "key": "Content-Type", "value": "application/json" }],
    "body": { "error": "user_not_found" },
    "rules": [{ "target": "path", "modifier": "", "operator": "regex", "value": "/users/missing$" }] } }
```

How rules evaluate (Mockora runtime):

| `target` | `modifier` | Value compared |
|----------|------------|----------------|
| `path` | ignored | the whole request path (use `regex` or `contains` for one segment) |
| `query` | parameter name | that query value |
| `header` | header name | that header value |
| `cookie` | cookie name | that cookie value |
| `body` | top-level field name (not a JSON path); empty = whole body | that field |
| `method` | ignored | the HTTP method |

`operator`: `equals`, `not_equals`, `contains`, `regex`, `null`, `empty`; `invert: true` negates.
Several rules combine with `rulesOperator` (`OR` unless set to `AND`). Selection: the first enabled
response whose rules match wins; otherwise the default (`isDefault`), then the first response
without rules. A response with no rules never matches by rules.
