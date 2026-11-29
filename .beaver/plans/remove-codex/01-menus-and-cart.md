---
phase: 01
title: Menus, cart and kit adapters offer Claude only
status: pending
depends_on: []
---

**Owner:** `dev`. Requires Gate 0 (00-overview).

## Goal

No prompt offers Codex or Both, kit-only asks no AI question, and every kit adapter renders Claude.
The renderer still supports `provider` until phase 02, so this phase is green on its own.

## Steps

- [ ] Read the beaver-kit and kit-only specs. With a throwaway script under `test/` (deleted in the last
  step), save the BEFORE renders, all with a Claude cart: the three kit-only skeletons, react-vite
  `getKitFileMap` with testing off and on, chrome-extension `getKitFileMap`.
- [ ] In `src/options/{react-vite,chrome-extension,backend}/constants/index.ts`, delete the `codex` and
  `both` rows of the AI menu. Change the `claude` row description to
  `AGENTS.md + CLAUDE.md + .claude/ agents + feature docs structure`. Fullstack needs no edit.
- [ ] Kit-only: delete `KIT_MENU_AI` in `src/options/kit-only/constants/index.ts`; delete `menuAI`, its
  call in `flowKitOnly` and the import in `src/options/kit-only/index.ts`; delete
  `KIT_MENU_AI_VALUE`, its import and `KitOnlyCore.ai` in `src/types/index.ts`.
- [ ] Delete all five `aiToProvider` copies and pass `provider: 'claude'` (a one-phase stopgap) in:
  `src/scaffold/react-vite/templates/kit-setup.ts`,
  `src/scaffold/chrome-extension/templates/kit-setup.ts`,
  `src/scaffold/kit-only/templates/{generic,react-vite,chrome-extension}-skeleton.ts`. Removing the
  menu rows alone does not typecheck: comparing the narrowed union with `'CODEX'` is an error.
- [ ] In the three skeletons drop ``(or your provider's equivalent)`` from the `claude /init` sentence.
- [ ] `test/helpers/scaffold-fixture.ts`: `ai: 'BOTH'` becomes `'CLAUDE'`; header comment "provider both"
  becomes "AI setup on". `test/kit-only-rerun.test.ts`: remove the `ai: 'BOTH'` line.
- [ ] Add one test to `test/kit-only-rerun.test.ts`: pre-existing `.codex/hooks.json` and
  `.agents/skills/x/SKILL.md` stay byte-identical after `scaffoldKitOnly`.
- [ ] Save the AFTER renders, diff against BEFORE, delete the throwaway script and its output by name.

## Verify

- Diff: kit-only `AGENTS.md` changes only in the `claude /init` sentence; every other file, and every
  react-vite / chrome-extension file, is byte-identical.
- `npm run typecheck` exits 0; `npm run build` exits 0; `npm test`: 141 tests / 10 files (computed).
- `npx tsx test/helpers/regen-dogfood.ts --check`: 33 rendered, 0/0/0.
- `npm pack --dry-run`: 38 files. `node .beaver/scripts/validate-structure.mjs`: passed.
- `git grep -nE "aiToProvider|KIT_MENU_AI|'CODEX'|\"CODEX\"|'BOTH'|\"BOTH\"" -- src test` prints nothing.

## Notes / risks

- Keep `NOT_USING` handling as is: layouts skip the kit on `cart.ai !== 'NOT_USING'`; Backend Node never
  calls the kit. `aiToProvider` mapped every other value to claude, so no other route reached Codex.
- `productDescription` stays gated on `notUsing` in the other flows and unconditional in kit-only.
- The backend and fullstack flows keep asking for AI; that is backend-fullstack's scope.

Commit message (human): `feat!: offer Claude Code as the only AI setup`.
