---
name: record-then-replay
description: >-
  Record real upstream traffic into a Mockora cassette, then replay it offline
  for deterministic tests. Use when the user wants to capture a real API's
  behaviour or stop tests depending on a live service.
---

# Record then replay

1. Ask the user for the upstream base URL and confirm they want real traffic sent to it.
2. `set_cassette_target` with that URL (`egress_denied` means it is off the allow-list; tell the user).
3. `set_traffic_mode` to `record`, then `start_mock` (or `restart_mock`). Have the user run their client or tests against the mock URL.
4. `get_cassette_summary` and `list_cassette_interactions` to confirm what was captured.
5. `set_traffic_mode` to `replay`. Unmatched calls now show as cassette misses in `get_logs` / `list_unmatched_requests`.
6. Between test runs, `reset_replay_session` for a clean replay.

Never call `clear_cassette` or `replace_cassette` without the user's explicit confirmation.
