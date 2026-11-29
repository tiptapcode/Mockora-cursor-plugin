---
name: mockora-status
description: Check the Mockora connection (desktop or server, version, token scopes) and list environments with their mock URLs and running state.
---

# Mockora status

Follow the `mockora-setup` skill.

1. `get_status`. On an error, use the skill's error table and stop with the fix.
2. `list_environments`.
3. Report one line for the connection (mode, version, scopes, workspace) and a table of
   environments: name, running, traffic mode, `url` or `gatewayUrl`, route count.
