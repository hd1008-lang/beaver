---
name: phase-table-slug-column
description: The Ordered-phases "Phase" cell must be the phase file's slug, not a prose title, or validate-plans warns per row
type: gotcha
keywords: [validate-plans, overview, ordered-phases, slug, tracker]
updated: 2026-11-29
---

In `00-overview.md` the table's "Phase" column must be the phase file's slug. Keep the human-readable title only in the phase file's `title:` frontmatter.

**Why:** Check A of `.beaver/scripts/validate-plans.mjs` resolves each row to `<NN>-<cell2>.md`; a prose title gives "phase file not found" for every row. (It scans active plans only, not `.archive/`.)
