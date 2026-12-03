---
phase: 03
title: Types, menu constants, flows and dispatch (no scaffolding yet)
status: done
depends_on: [01]
---

## Goal

Both new project types are wired end-to-end through menus, cart types and dispatch. The
scaffold call is a deliberate stub (`throw new ScaffoldError('not implemented')`) so this
phase lands green on its own.

## Steps

- [x] Read the `beaver-conventions` skill (menu/cart/template rules) and
      `.beaver/docs/features/react-vite/react-vite.spec.en.md` (the cart pattern this mirrors).
- [x] `src/constants/index.ts:19` — insert `BackendApi` (`value: 'BACKEND_API'`,
      `disabled: false`) and `Fullstack` (`value: 'FULLSTACK'`, `disabled: false`)
      **between** `ChromeExtension` and `Nuxt`, so the Nuxt teaser stays last in the rendered
      menu. Do not touch the `choices` array in `src/options/index.ts` — the
      `enabledKeys` filter at `:9` picks them up automatically.
- [x] `src/options/backend/constants/index.ts` — new file. Declare with **`as const`, never
      `: MenuOptions`** (the `MenuOptions` annotation at
      `src/options/react-vite/constants/index.ts:3` collapses every `*_VALUE` to `string`;
      `HARNESS_MENU_PROJECT_TYPE` proves `as const` still satisfies
      `selectFromMenu<T extends MenuOptions>` — see `src/options/harness-only/index.ts:67`):
      - `BACKEND_MENU_LANGUAGE` = `{ go: 'GO_FIBER', node: 'NODE_EXPRESS' }` — both enabled
      - `BACKEND_MENU_DATABASE` = `{ jsonFile: 'JSON_FILE', mysql: 'MYSQL' }` — mysql
        `disabled: true`, `description: 'Upcoming...'`
      - `BACKEND_MENU_AUTH` = `{ notUsing: 'NOT_USING', jwt: 'JWT' }`
      - `BACKEND_MENU_TESTING` = `{ notUsing: 'NOT_USING', standard: 'STANDARD' }`
      - `BACKEND_MENU_AI` — four rows identical to `REACT_MENU_AI`
- [x] `src/types/index.ts` — generalise the `EnabledKeys` pattern at `:38-42` into a reusable
      mapped type, then add the two interfaces after `:85`:
      ```ts
      type EnabledValue<T extends Record<string, { value: string; disabled: boolean }>> =
        { [K in keyof T]: T[K]['disabled'] extends false ? T[K]['value'] : never }[keyof T];
      ```
      `BackendCore`: `type` (`'BACKEND_API'`), `projectName`, `language`, `database`
      (`EnabledValue<typeof BACKEND_MENU_DATABASE>` → narrows to `'JSON_FILE'`), `auth`,
      `testing`, `ai`, `productDescription`.
      `FullstackCore`: `type` (`'FULLSTACK'`), `projectName`; FE half `layout, router,
      stateManagement, query, css, linter` (same value types as `ReactViteCore:61-66`); BE half
      `language, database, auth`; shared `testing` (one question drives both halves), `ai`,
      `productDescription`.
- [x] `src/types/index.ts:57` — extend the `Cart` union with `BackendCore | FullstackCore`.
- [x] `src/options/backend/index.ts` — new file. Copy `selectFromMenu` locally (4th verbatim
      copy is the convention here, not debt). Question order:
      `projectName → language → database → auth → testing → ai → if (ai !== 'NOT_USING') productDescription`
      (gate mirrors `src/options/react-vite/index.ts:133`). `projectName` uses the existing
      `[a-zA-Z0-9_-]` validation.
- [x] `menuDatabase` must **not** use `selectFromMenu` — it filters out disabled rows at
      `:22`. Build the choices by hand exactly like `src/options/index.ts:16-21`: the JSON row
      normally, then `new Separator()`, then the MySQL row with
      `disabled: BACKEND_MENU_DATABASE.mysql.description as string`.
- [x] `src/options/fullstack/{constants,index}.ts` — new file (`index.ts` only; no separate
      `constants` module was needed — it imports the react-vite FE constants and the backend
      constants directly, matching "no speculative abstraction"). Ask the FE questions, then
      the BE questions, then **one** shared testing question, then ai/productDescription.
- [x] `src/options/index.ts:35` — add two `else if` branches with dynamic `import()`, matching
      the exact shape of `:33-35`. Point them at `flowBackend` / `flowFullstack`, whose
      scaffold call is temporarily `throw new ScaffoldError('not implemented')`
      (`src/scaffold/errors.ts`).
- [x] `package.json` scripts — add `"typecheck": "tsc --noEmit"`. tsup does not typecheck, and
      this feature adds two branches to the `Cart` discriminated union.

## Verify

- [x] `npm run typecheck` clean.
- [x] `npm run build` clean.
- [x] `npm test` green with zero snapshot churn (124/124).
- [~] Manual: `npm run dev` → `Backend API` path — partial. Piped-keystroke simulation
      (non-TTY) confirmed top-menu selection reaches `flowBackend`'s `Project name:` prompt
      without error; `@inquirer`'s `input()` prompt requires a real TTY to drive further
      piped keystrokes reliably (piping caused a silent `ExitPromptError` on stdin EOF rather
      than a full walkthrough). MySQL-greyed rendering and the `ScaffoldError` ending were
      verified by other means: a throwaway render script (`menuDatabase`'s hand-built
      choices) and a full-project `tsc --noEmit` type-level assertion, not a live TTY run to
      completion. See phase-close report for details.
- [~] Manual: `npm run dev` → `Fullstack` path — same partial verification as Backend API
      (top-menu selection into `flowFullstack`'s `Project name:` prompt confirmed live;
      full walkthrough not completed for the same non-TTY reason).
- [x] Manual: `npm run dev` → confirmed `Nuxt` is still the last (disabled) row in the top
      menu, both by live run and by rendering `MENU_OPTIONS_LEVEL_1` keys in order.

## Notes / risks

- The `as const` vs `: MenuOptions` distinction is the highest-value detail in this phase.
  Getting it wrong compiles fine but degrades every `*_VALUE` type to `string`, and the loss
  only shows up much later as missing exhaustiveness errors.
- `EnabledValue<typeof BACKEND_MENU_DATABASE>` = `'JSON_FILE'` is the mechanism that makes
  MySQL a typed drop-in: flipping `disabled: false` widens the union and TypeScript then
  reports every unhandled site.
- Rollback: all edits are additive; the stub throw keeps every code path safe to ship
  mid-feature (the menu rows are reachable but fail loudly instead of writing junk).
