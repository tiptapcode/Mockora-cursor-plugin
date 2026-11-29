# Headers and redacted secrets

## Header rows

```json
{ "key": "X-Trace", "value": "{{uuid}}", "enabled": true, "description": "Correlation id" }
```

| Field | Default | Notes |
|-------|---------|-------|
| `key` | required | A valid HTTP header name (no spaces); invalid names are refused (`invalid_header`) |
| `value` | required | No CR/LF |
| `enabled` | `true` | `false` = kept in Studio's table, not sent |
| `description` | none | Note shown in Studio |

The same row shape is used for response `headers` and `update_environment` `headers`.

## Editing safely

1. `get_route` (or `get_environment` for environment headers).
2. Copy the full `headers` array as read.
3. Change only the rows you mean to; keep `enabled: false` rows and every `description`.
4. Send the array in `update_response` `patch` (or `update_environment`).
5. `get_route` again: the disabled rows are still disabled.

If you don't need to change headers, leave `headers` out entirely.

## Redaction marker

| You send | Result |
|----------|--------|
| A row whose `value` is exactly `[redacted]`, on a key that already holds a secret | The stored secret is kept |
| `[redacted]` on a key that has no stored value | 400; Mockora can't invent the secret |
| The row left out of the array | The row and its secret are **deleted** |

Rules:

- Never drop a redacted row to make an error go away.
- Never guess, recover or type a secret you don't have. Ask the user to enter it in Studio.
- Never paste a secret the user shares into a file or commit; if they need it in a mock, they
  enter it in Studio.
