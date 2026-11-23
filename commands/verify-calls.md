# Verify calls

Check that a client made the expected calls to a Mockora mock.

1. Ask for the environment and the expected call (method, path, optional query, headers, body, and count such as `exactly: 1`).
2. `verify_calls` with that pattern. For a secret header (`Authorization`, `Cookie`, API keys), prefer
   `true` / `false` to check it was or was not sent. Matching its exact value needs a token with the
   `write` scope, and `[redacted]` is never a valid value.
3. Report `ok`, `actualCount` and, on failure, each near-miss with the fields that differed.
