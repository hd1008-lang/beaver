---
name: writescope-prefix-and-kb-rewrite
description: Guard scopes match by prefix, and buildKitFileMap's kb() rewrites scripts/ to .beaver/scripts/; never put scripts/ in a devWriteScope.
type: gotcha
keywords: [writescope, devwritescope, kb, scripts, agent-guard, prefix]
updated: 2026-11-29
---

- agent-guard-core matches each writeScope entry with `rel.startsWith(prefix)`, so a file entry such as `package.json` also covers `package.json.bak`, `README.md` covers `README.mdx`, `.env.example` covers `.env.example.local`. Exact files are not possible.
- `kb()` in `buildKitFileMap` prefixes any scope entry starting with `plans/ docs/ backlog/ scripts/` with baseDir. A `scripts/` entry (meant for a project's own scripts dir) therefore becomes `.beaver/scripts/`, letting dev edit the guard and validators. Leave it out; the project's own `scripts/docker-entrypoint.sh` is main-session only.
- Never add `.env` or `data/` to a scope. `test/backend-kit.test.ts` asserts no dev/test-writer scope covers `.beaver/scripts/`, `.claude/`, `.env`, `data/`.
- A new vitest snapshot file is not written under `CI=1`; run `npx vitest run <file>` once without it, then verify with `CI=1`.
