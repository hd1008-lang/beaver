---
id: "0021"
title: "MySQL repository adapter — drop-in behind the existing Repository interface"
status: open
source: plans/backend-fullstack/00-overview.md
severity: low
created: 2026-08-09
---

## Symptom

`BACKEND_MENU_DATABASE.mysql` (`src/options/backend/constants/index.ts`) ships as
`disabled: true` ("Upcoming...") — a deliberate teaser row, not a bug. Because
`BACKEND_MENU_DATABASE_VALUE = EnabledValue<typeof BACKEND_MENU_DATABASE>`
(`src/types/index.ts`) narrows to the disabled-filtered union, `BackendCore.database`
and `FullstackCore.database` are currently typed as `'JSON_FILE'` only — MySQL doesn't
exist as a real code path anywhere yet.

## Tried

N/A — this entry is filed proactively per `plans/backend-fullstack/00-overview.md`
"First-touch dev tasks" (the planner agent's guard hard-blocks writes to
`.beaver/backlog/`, so `dev` files it during phase execution instead). Not a runtime
blocker; Phase 04 (Backend × Node) completed successfully without touching this.

## Why parked

Explicit non-goal of the whole `backend-fullstack` plan (see
`plans/backend-fullstack/00-overview.md` "Non-goals": "MySQL implementation. The menu
row is a `disabled: true` teaser. The Repository interface exists so MySQL is a later
drop-in"). Implementing it now would be scope creep on Phase 04-10, all of which target
the JSON-file store.

## Suggested direction

Flip `disabled: false` on the `mysql` row in `BACKEND_MENU_DATABASE`. That widens
`EnabledValue<typeof BACKEND_MENU_DATABASE>` and TypeScript will report every call site
that doesn't yet handle the new union member (`getBackendFileMap`'s `switch` in
`src/scaffold/backend/templates/backend-map.ts` currently only branches on
`cart.language`, not `cart.database` — a MySQL branch would likely live inside
`getNodeFileMap`/a future Go equivalent, swapping which repository implementation is
selected). Then implement:

- Node: `src/repositories/mysql/` implementing the existing `NoteRepository` interface
  (`list/get/create/update/remove`, all `Promise`-returning, `get`/`update` return
  `| null`) — see `src/scaffold/backend/templates/node/repositories.ts` /
  `json-note-repository.ts` for the contract this must satisfy.
- Go (once Phase 05 lands): `internal/mysqlrepo/` against `internal/note/repository.go`'s
  interface.

The JSON store's single-process limitation, stated in the generated README
(`src/scaffold/backend/templates/readme.ts`), is the actual motivation for this row
existing at all — it's the answer to "why is there a MySQL menu option if it's
disabled?".
