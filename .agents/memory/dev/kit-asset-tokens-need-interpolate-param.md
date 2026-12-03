---
name: kit-asset-tokens-need-interpolate-param
description: A new {{token}} in a kit-assets file must be added to its interpolate params in shared/kit-setup.ts; tokenized assets are not valid on their own.
type: gotcha
keywords: [kit-assets, token, interpolate, docs-shared, kit-setup]
updated: 2026-11-29
---
- Adding a `{{token}}` to an asset requires adding it to that asset's `interpolate(...)` params in `src/scaffold/shared/kit-setup.ts`. `interpolate` in `src/scaffold/shared/assets.ts` throws "unreplaced token(s) remain" on any leftover.
- `kit-assets/scripts/_docs-shared.mjs` holds placeholders (`DOCS_DIR = '{{docsDir}}'`, `{{flowEnumJson}}`, `{{layerEnumJson}}`), so it is not valid JS as-is. A test cannot import it and must take values from the render (`test/helpers/prepare-guard-dir.ts` does this for the guard files).
