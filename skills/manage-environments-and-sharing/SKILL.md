---
name: manage-environments-and-sharing
description: >-
  Create, configure, start, stop, export, import, copy and organize Mockora
  environments and folders (port, base path, CORS, environment headers,
  latency), and explain how to share a folder or environment with teammates
  through links and email invitations on a Mockora server. Use when the user
  asks to "create a mock environment", "change the port", "start/stop the
  mock", "export the mock to the repo", "duplicate this environment",
  "organize routes into folders", "share this folder", "invite a teammate", or
  "copy a link to this collection".
---

# Environments, folders and sharing

**Deletes are destructive: ask every time, then pass `confirm: true`. Sharing is done in Studio,
not through MCP tools.**

## Workflow: environments

1. `list_environments` (optionally `workspaceId`) → id, port, `url`, `gatewayUrl`, `running`,
   `trafficMode`, `version`. `get_environment` for the full definition.
2. Create: `create_environment` (`name`, optional `port`, `endpointPrefix`, `workspaceId`).
3. Configure: `update_environment` with `expectedVersion` and only the fields to change: `name`,
   `port`, `hostname`, `endpointPrefix`, `latencyMs`, `cors`, `headers`, `restoreRuntimeState`.
   Traffic mode and record target are not here: use `set_traffic_mode` / `set_cassette_target`.
4. Run: `start_mock` (returns `url` and `gatewayUrl`), `stop_mock`, `restart_mock`. Start and
   stop are idempotent.
5. Copy or check in: `export_environment` (secrets stripped) → save as e.g.
   `mocks/<name>.mockora.json`; `import_environment` with that `document` creates a **new**
   environment with new ids (never overwrites), traffic mode `mock`.

## Workflow: folders

`create_folder` (`name`), `rename_folder` (`folderId`, `name`), `reorder_folders` (every folder id
of the environment exactly once, in the new order). Move a route with `update_route` `folderId`
(`null` = ungrouped). `delete_folder` keeps the routes as ungrouped.

## Sharing (server mode only)

There are no MCP tools for sharing, and the sharing API accepts only a signed-in Studio session,
not tokens. Explain the Studio steps instead:
[references/sharing.md](references/sharing.md). On Mockora desktop, sharing answers 409
`sharing_requires_server_mode`.

## Example: export for the repo

1. `export_environment` `{ "environmentId": "env_1" }`.
2. Write `environment` to `mocks/payments.mockora.json` and tell the user secret header values
   were stripped, so they must be re-entered after import.

## Gotchas

- `port` must be free; omit it on create to get the next free one. Changing `port`, `hostname` or
  TLS restarts the mock and starts a new replay session.
- `gatewayUrl` (`<api>/m/<environmentId>/<prefix>`) is stable across port changes; prefer it in
  shared config. In server mode, record/replay through it needs `X-Mockora-Env-Token`.
- `reorder_folders` fails unless the list holds every folder id once.
- `import_environment` refuses documents containing `[redacted]` values: put real values back or
  remove those headers first.
- A share link alone never grants access; the person must accept an invitation or already be a
  member.

## Verify

`list_environments` shows the change (`running`, port, `version` bumped); for a started mock, curl
one route at `url`.
