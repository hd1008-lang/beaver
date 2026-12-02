---
name: fullstack-kit-scope-and-text
description: Fullstack kit is written fresh; dev scope starts web/, Node-only test-writer starts web/test/, prose mirrors the web and server templates.
type: gotcha
keywords: [fullstack, kit-setup, writescope, test-writer, web, server, primary-dir]
updated: 2026-12-03
---

- `getFullstackKitFileMap` reuses only `backendSlug`; all prose is fresh and restates the real web/ and server/ templates (paths like `server/src/index.ts`, `server/cmd/server/main.go`), so changing those templates means updating it.
- `devWriteScope` must start `web/` and Node's `testWriteScope` must start `web/test/`, else validate-structure's primary-dir uniqueness fails (R1). Go never gets a test-writer.
- The kit is emitted only from `getFullstackFileMap` when `ai !== 'NOT_USING'`; both halves are built with `ai: 'NOT_USING'`, so exactly one root AGENTS.md results.
- Verify with a real fixture: `npx tsx test/helpers/scaffold-fullstack-fixture.ts <abs-path> <lang> <auth> <testing> <layout> CLAUDE`, then `node .beaver/scripts/validate-structure.mjs` inside it.
