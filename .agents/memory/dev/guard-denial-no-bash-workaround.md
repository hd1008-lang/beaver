---
name: guard-denial-no-bash-workaround
description: On an agent-guard denial do not route around it with Bash; edit the source template and regen. Scope policy lives in the beaver-kit spec.
type: feedback
keywords: [agent-guard, writescope, denial, regen]
updated: 2026-11-29
---
Current WRITE_SCOPES / agent-guard policy is documented in `.beaver/docs/features/beaver-kit/beaver-kit.spec.en.md` ("Agent Registry" and "Derived invariants"). Check there instead of memory.

**Why:** a guard denial means the path is out of scope on purpose.

**How to apply:** never use Bash file tricks to get around a denial. Regenerated output goes through the source template plus `npx tsx test/helpers/regen-dogfood.ts`.
