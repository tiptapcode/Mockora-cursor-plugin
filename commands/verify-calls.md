---
name: verify-calls
description: Check that a client made the expected calls to a Mockora mock (method, path, query, headers, body, count) and report near-misses.
---

# Verify calls

Follow the `verify-mock-calls` skill.

1. Ask for the environment and the expected call: method, path, optional query, headers, body,
   and a count such as `exactly: 1`.
2. `verify_calls` with that pattern. For a secret header (`Authorization`, `Cookie`, API keys),
   use `true` / `false` to check it was or was not sent. Never use `[redacted]` as a value.
3. Report `ok` and `actualCount`, and on failure each near-miss with the fields that differed.
