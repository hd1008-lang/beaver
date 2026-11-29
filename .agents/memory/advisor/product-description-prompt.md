---
name: product-description-prompt
description: productDescription shipped as a required one-liner in AGENTS.md; alternatives already rejected, such as a config file or a structured brief
type: decision
keywords: [productdescription, agents-md, project-overview, prompt]
updated: 2026-11-29
---

Shipped: `productDescription` is a required one-line prompt, rendered under `## Project
Overview` in `kit-assets/AGENTS.md` (beaver-kit spec, "Product Description Field" and Key
Decision 5). The original advice was to make it optional; the spec chose required.

Alternatives advised against:
- A new config file under `.beaver/`: adds a read path nothing else consumes and a second
  source of truth.
- Inferring it from the project name (too thin) or from git (no description there).
- A multi-line or structured product brief: the seed feature docs (for example
  `home.spec.en.md`) and the docs-writer agent already cover that; a brief would duplicate docs
  and drift.

**Why:** generated agents need to know what the app is for, and one line in AGENTS.md gives them
that with no new file.

**How to apply:** if someone asks for richer product context, route it to feature docs through
docs-writer instead of adding prompts, cart fields or config files.
