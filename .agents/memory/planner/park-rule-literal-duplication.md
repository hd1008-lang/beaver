---
name: park-rule-literal-duplication
description: The "Park rule (anti-loop)" section is identical in every dev agent template; keep it as a literal copy, no shared helper
type: decision
keywords: [park-rule, dev-agent, template, duplication, kit-only]
updated: 2026-11-29
---

Park-rule wording is cart-independent: the "## Park rule (anti-loop)" section is the same text in the react-vite and chrome-extension `templates/kit-setup.ts` and in the three `src/scaffold/kit-only/templates/*-skeleton.ts`. Copy it literally into any new dev agent template.

**Why:** indirection for one paragraph costs more than it saves.
