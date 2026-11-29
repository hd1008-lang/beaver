---
phase: 08
title: Fullstack harness adapter (one harness, at root only)
status: pending
depends_on: [06, 07]
---

## Goal

A fullstack project with `ai !== 'NOT_USING'` emits **exactly one** harness, at the root,
covering both halves — and nothing harness-shaped appears under `web/` or `server/`.

## Steps

- [ ] `src/scaffold/fullstack/templates/harness-setup.ts` — new file (~150 lines) exporting
      `getFullstackHarnessFileMap(cart: FullstackCore): FileMap`. **Write it fresh; do not
      merge with the react-vite adapter.** Merging would require refactoring the 456-line
      `src/scaffold/react-vite/templates/harness-setup.ts` to expose its prose as composable
      fragments — the speculative abstraction `AGENTS.md` forbids. Reuse only the small
      helpers already exported from the Phase 06 backend adapter, and only where the text is
      genuinely identical.
- [ ] Parameters passed to `buildHarnessFileMap`:
      - `flowEnum`: `ui, api, data, [auth], infra, architecture, onboarding, _meta`
      - `layerEnum`: `web, server, _cross`
      - `devWriteScope`: `['web/','server/','data/','Dockerfile','docker-compose.yml','package.json','.github/','backlog/','plans/']`
      - `testing`: Node → `testWriteScope: ['web/test/','server/test/','web/src/','server/src/']`;
        Go → **`undefined`** (same R1 reasoning as Phase 06)
      - `seedDocs`: one end-to-end spec covering both halves
- [ ] `conventionsSkill` adds, on top of the backend rules (no direct `data/db.json` access,
      error envelope, config via env only): **never import across `web/` ↔ `server/` — the
      HTTP contract is the only coupling**, plus the CORS + `VITE_API_URL` wiring rule.
- [ ] Wire it into `getFullstackFileMap`'s final conditional spread (the `[]` placeholder left
      by Phase 07).
- [ ] `src/options/harness-only/constants/index.ts:34` — add a `Fullstack` row to
      `HARNESS_MENU_PROJECT_TYPE`.
- [ ] `src/scaffold/harness-only/index.ts:13-17` — add the `Fullstack` case pointing at a new
      `src/scaffold/harness-only/templates/fullstack-skeleton.ts`, modelled on
      `generic-skeleton.ts`. The skeleton `AGENTS.md` must include the Agent Routing table and
      the PARK RULE section.
- [ ] Add the harness assertions to `test/fullstack-filemap.test.ts`: exactly **one**
      `AGENTS.md` in the map; **zero** paths matching
      `^(web|server)/(AGENTS\.md|CLAUDE\.md|\.claude/|\.codex/|\.agents/|\.beaver/)`;
      harness files present at root only; `scripts/docker-entrypoint.sh` at root does not
      collide with the harness's own scripts (which live under `.beaver/scripts/`).

## Verify

- [ ] `npm run typecheck` + `npm test` green; the new fullstack harness assertions pass for
      all four combos.
- [ ] Scaffold a Node fullstack fixture with `ai` on and `testing: 'STANDARD'`, then from the
      project root run `node .beaver/scripts/validate-structure.mjs` — exit 0, no primary-dir
      collision.
- [ ] Repeat for a Go fullstack fixture (`testing: 'STANDARD'`, no test-writer expected) —
      `node .beaver/scripts/validate-structure.mjs` exits 0.
- [ ] In both fixtures, confirm `WRITE_SCOPES` in the emitted guard lists `web/` and `server/`
      for `dev`, and that `.codex/agents/dev.toml`'s `scopeList` matches.
- [ ] `npx tsx test/helpers/regen-dogfood.ts --check` reports 0 differing / 0 missing /
      0 orphaned.

## Notes / risks

- Carries **R1**. The `devWriteScope` array's **first** element (`'web/'`) becomes `dev`'s
  primary owned dir. Any other agent whose scope also starts with `web/` would trip
  `validate-structure.mjs`'s uniqueness check — the reason the Node `testWriteScope` starts
  with `web/test/` rather than `web/`.
- The "exactly one `AGENTS.md`" assertion is what proves the `ai: 'NOT_USING'` suppression on
  both halves (Phase 07's `carts.ts`) actually works. If it fails, the bug is in the cart
  adapters, not here.
- Rollback: revert the conditional spread in `getFullstackFileMap` back to `[]` and the
  fullstack project degrades to harness-free but still working.
