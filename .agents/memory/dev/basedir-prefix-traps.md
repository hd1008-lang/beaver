---
name: basedir-prefix-traps
description: baseDir prefix refactors: precompute whole joined tokens (plansDir) and thread the prefix through every consumer, incl. asset script imports.
type: gotcha
keywords: [basedir, token, plansdir, interpolate, kit-setup]
updated: 2026-11-29
---
Two recurring traps when threading a path prefix such as `baseDir` (`'.beaver'` for this repo, default `''`):

1. Interpolating `{{token}}` next to a hardcoded separator (`{{baseDir}}/plans/`) breaks when the token is `''` (leading slash). Pre-compute the whole joined string as its own token instead: `kbDir()` in `src/scaffold/shared/kit-setup.ts` yields `plansDir`, `docsDir`, `backlogDir`, `scriptsDir`.
2. The prefix must reach every consumer, not just FileMap keys and prose. Relative `import` / `require` paths in asset scripts that cross a movable/immovable boundary keep working syntactically but resolve wrong once one side moves.

**How to apply:** grep asset scripts for `from '\.\./` and hardcoded bare dir constants before declaring such a refactor complete. Confirmed 2026-07-12.
