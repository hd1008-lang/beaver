---
name: kitparams-render-fields
description: Throwaway buildKitFileMap renders need every required KitParams field; flowEnum/layerEnum must be arrays and seedDocs an array, else TypeError.
type: gotcha
keywords: [kitparams, buildkitfilemap, flowenum, seeddocs, render]
updated: 2026-11-29
---
`KitParams` (`src/scaffold/shared/kit-setup.ts`) required fields: `projectName`, `slug`, `productDescription`, `provider`, `flowEnum`, `layerEnum`, `reminderTrigger`, `projectSections`, `extraRoutingRows`, `conventionsSkill`, `devAgent`, `seedDocs`. `baseDir` is optional and defaults to `''`.

- `flowEnum` / `layerEnum` must be `string[]` (they are `.join()`ed). A plain string fails silently at render time with `TypeError: .join is not a function`.
- `seedDocs` must be an array (`...params.seedDocs` throws `not iterable` otherwise); `[]` is fine.
- `projectSections` and `extraRoutingRows` are interpolated into the AGENTS.md asset, so a missing one throws at render.

**How to apply:** after adding a `KitParams` field, run `grep -rn beaverParams test/`: fixtures spread `beaverParams` (`test/helpers/beaver-params.ts`) and need explicit overrides for the new field.
