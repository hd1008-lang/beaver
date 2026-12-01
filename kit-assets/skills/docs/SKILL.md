---
name: {{slug}}-docs
description: How to find and write knowledge-base docs for {{projectName}}. Use when asked "is there a doc about…", "explain the X feature/flow", "document this", "write a spec", or the Vietnamese equivalents ("có tài liệu về…", "giải thích flow…", "viết tài liệu/spec…"). Also use before modifying any documented feature.
---

# {{projectName}} Docs Guide

## Finding docs (DOCS-FIRST)

1. Start at `{{docsDir}}/INDEX.md` — grouped By Feature / By Flow / By Layer, plus a keyword reverse-index.
2. Narrow with frontmatter grep (never semantic-search bodies):
   ```bash
   grep -rlE '^feature: home' {{docsDir}}/
   grep -rlE '^feature: home' {{docsDir}}/ | xargs grep -lE '^flow: ui'
   ```
3. Read candidate doc bodies (≤5 files), then follow their `related:` links.
4. Only open source when docs are insufficient — and state what the docs already covered.

## Writing docs

1. Copy `{{docsDir}}/_template.md`; every field is required (see `{{docsDir}}/README.md` for placement + naming).
2. Frontmatter axes: `feature` (folder under {{docsDir}}/features/ or `_app`), `flow` ({{flowEnumSlash}}), `layer` ({{layerEnumSlash}}).
3. Keywords: lowercase, prefer real symbol/file names an engineer would grep for.
4. Rebuild + validate, then commit doc and INDEX.md together:
   ```bash
   node {{scriptsDir}}/build-docs-index.mjs && node {{scriptsDir}}/lint-docs-frontmatter.mjs
   ```
