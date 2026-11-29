# Argument examples

All writes need `expectedVersion` (the latest `version` you read).

## New route, XML body

```json
{ "environmentId": "env_1", "expectedVersion": 3, "method": "GET", "path": "/feed",
  "responses": [{ "label": "OK", "statusCode": 200,
    "headers": [{ "key": "Content-Type", "value": "application/xml" }],
    "body": "<feed><item id=\"1\">Hello</item></feed>" }] }
```

## Change status and body of one variant (`update_response`)

```json
{ "environmentId": "env_1", "routeId": "rt_1", "responseId": "res_ok", "expectedVersion": 4,
  "patch": { "statusCode": 201, "body": { "id": "{{uuid}}", "createdAt": "{{now}}" } } }
```

## Make the error variant the default for a demo

```json
{ "environmentId": "env_1", "routeId": "rt_1", "responseId": "res_500", "expectedVersion": 5,
  "makeDefault": true }
```

## Return a different body for a query value (rule)

```json
{ "environmentId": "env_1", "routeId": "rt_search", "expectedVersion": 6,
  "response": { "label": "Empty results", "statusCode": 200, "body": { "items": [] },
    "rules": [{ "target": "query", "modifier": "q", "operator": "equals", "value": "nothing" }] } }
```

## Rate-limit sequence: two OKs then 429 forever

```json
{ "environmentId": "env_1", "routeId": "rt_1", "expectedVersion": 7,
  "responseMode": "sequential", "sequenceEnd": "stick-on-last" }
```

Then order the responses OK, OK, 429 with `update_route` and the full `responses` list. Build it
from `get_route` and copy each response unchanged: same `id`, every header row with its
`enabled` and `description`, and `[redacted]` values exactly as read (they keep the stored secret).
If Mockora refuses a marker (older versions answer `validation_failed`), stop and ask the user to
reorder in Studio; never drop the row.

## Environment-wide CORS, header and delay

```json
{ "environmentId": "env_1", "expectedVersion": 8, "cors": true, "latencyMs": 150,
  "headers": [{ "key": "X-Mock", "value": "mockora", "enabled": true, "description": "Marks mock responses" }] }
```
