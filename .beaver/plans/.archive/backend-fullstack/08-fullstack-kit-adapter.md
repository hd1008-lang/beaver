---
phase: 08
title: Fullstack kit adapter (one kit, at root only)
status: done
depends_on: [06, 07]
---

## Goal

A fullstack project with `ai !== 'NOT_USING'` emits **exactly one** kit, at the root,
covering both halves — and nothing kit-shaped appears under `web/` or `server/`.

## Steps

- [x] `src/scaffold/fullstack/templates/kit-setup.ts` — new file (~150 lines) exporting
      `getFullstackKitFileMap(cart: FullstackCore): FileMap`. **Write it fresh; do not
      merge with the react-vite adapter.** Merging would require refactoring the 456-line
      `src/scaffold/react-vite/templates/kit-setup.ts` to expose its prose as composable
      fragments — the speculative abstraction `AGENTS.md` forbids. Reuse only the small
      helpers already exported from the Phase 06 backend adapter, and only where the text is
      genuinely identical.
- [x] Parameters passed to `buildKitFileMap`:
      - `flowEnum`: `ui, api, data, [auth], infra, architecture, onboarding, _meta`
      - `layerEnum`: `web, server, _cross`
      - `devWriteScope`: `['web/','server/','data/','Dockerfile','docker-compose.yml','package.json','.github/','backlog/','plans/']`
      - `testing`: Node → `testWriteScope: ['web/test/','server/test/','web/src/','server/src/']`;
        Go → **`undefined`** (same R1 reasoning as Phase 06)
      - `seedDocs`: one end-to-end spec covering both halves
- [x] `conventionsSkill` adds, on top of the backend rules (no direct `data/db.json` access,
      error envelope, config via env only): **never import across `web/` ↔ `server/` — the
      HTTP contract is the only coupling**, plus the CORS + `VITE_API_URL` wiring rule.
- [x] Wire it into `getFullstackFileMap`'s final conditional spread (the `[]` placeholder left
      by Phase 07).
- [x] `src/options/kit-only/constants/index.ts` — add a `Fullstack` row to
      `KIT_MENU_PROJECT_TYPE`.
- [x] `src/scaffold/kit-only/index.ts` — add the `Fullstack` case to `getFileMap`, pointing at a new
      `src/scaffold/kit-only/templates/fullstack-skeleton.ts`, modelled on
      `generic-skeleton.ts`. The skeleton `AGENTS.md` must include the Agent Routing table and
      the PARK RULE section.
- [x] Add the kit assertions to `test/fullstack-filemap.test.ts`: exactly **one**
      `AGENTS.md` in the map; **zero** paths matching
      `^(web|server)/(AGENTS\.md|CLAUDE\.md|\.claude/|\.agents/|\.beaver/)`;
      kit files present at root only; `scripts/docker-entrypoint.sh` at root does not
      collide with the kit's own scripts (which live under `.beaver/scripts/`).

## Verify

- [x] `npm run typecheck` + `npm test` green; the new fullstack kit assertions pass for
      all four combos.
- [x] Scaffold a Node fullstack fixture with `ai` on and `testing: 'STANDARD'`, then from the
      project root run `node .beaver/scripts/validate-structure.mjs` — exit 0, no primary-dir
      collision.
- [x] Repeat for a Go fullstack fixture (`testing: 'STANDARD'`, no test-writer expected) —
      `node .beaver/scripts/validate-structure.mjs` exits 0.
- [x] In both fixtures, confirm `WRITE_SCOPES` in the emitted guard lists `web/` and `server/`
      for `dev`.
- [x] `npx tsx test/helpers/regen-dogfood.ts --check` reports 0 differing / 0 missing /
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
  fullstack project degrades to kit-free but still working.

## Completion notes (2026-12-03)

- Verified by tsc, build, the full vitest run (917 pass) and `regen-dogfood.ts --check` (0/0/0),
  using the equivalents of `npm run typecheck` / `npm test`. Two real fixtures were scaffolded
  with `scaffold-fullstack-fixture.ts` (new optional 7th argument `ai`): Node FSD (JWT, testing,
  CLAUDE) and Go BPR (JWT, testing, CLAUDE). In both, `validate-structure.mjs`,
  `lint-docs-frontmatter.mjs` and `validate-plans.mjs` exit 0, `WRITE_SCOPES.dev` starts with
  `web/`, `server/`, and no kit path appears under `web/` or `server/`.
- Only Node + testing STANDARD emits a test-writer (scope `web/test/`, `server/test/`,
  `web/src/`, `server/src/`); Go never does (R1), its dev agent writes the tests.
- Only `backendSlug` was reused from the backend adapter; everything else is written fresh in
  `src/scaffold/fullstack/templates/kit-setup.ts`.
- `dev` scope includes `data/` as the plan lists it, while the prose rule says never to touch
  `data/*.json` by hand; the guard allows it, the rule is advisory.
- Kit-only gained `Fullstack` (`FULLSTACK`), language-neutral skeleton like the backend one;
  rendered once and checked with `validate-structure.mjs` and `lint-docs-frontmatter.mjs`.
- `test/fullstack-filemap.test.ts`: "emits no Beaver Kit yet" became "no kit when ai is
  NOT_USING", plus kit assertions for all four language x layout combos x auth x testing.
- Docs follow-up for docs-writer: the beaver-kit and kit-only specs still say Fullstack stops
  with "not implemented" and list no fullstack adapter.
