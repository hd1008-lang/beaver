import { KitOnlyCore } from '@src/types';
import { FileMap } from '@src/scaffold/utils';
import { buildKitFileMap } from '@src/scaffold/shared/kit-setup';
import { backendSlug } from '@src/scaffold/backend/templates/kit-setup';

// `beaver --ai` for an existing backend. This flow never asks the language, so
// everything here is language-neutral: the dev scope is the union of the Node and
// Go layouts, and no text names a framework, store or test runner. Like the
// generic skeleton, conventions are a stub for `claude /init` to replace.
// No `testing` param: `--ai` has no testing question, so no test-writer is emitted.

const baseDir = '.beaver';
const docsDir = `${baseDir}/docs`;
const scriptsDir = `${baseDir}/scripts`;
const backlogDir = `${baseDir}/backlog`;

// Same exclusions as the scaffolded Node backend: no `scripts/` (kb() would map it
// to the guard's own directory), no `.env`, no `data/`.
const DEV_WRITE_SCOPE = [
  'src/',
  'internal/',
  'cmd/',
  'test/',
  'package.json',
  'package-lock.json',
  'tsconfig.json',
  'vitest.config.ts',
  'go.mod',
  'go.sum',
  '.env.example',
  '.gitignore',
  '.dockerignore',
  'Dockerfile',
  'docker-compose.yml',
  'README.md',
  '.github/',
  'backlog/',
  'plans/',
];

const projectSectionsTemplate = (): string =>
  `Run \`claude /init\` to auto-generate detailed
project sections tailored to this codebase (language, framework, commands, layout) — merge the
output into this file's \`## Project Overview\` area. \`CLAUDE.md\` stays a thin \`@AGENTS.md\` adapter.

## Docs

- \`${docsDir}/INDEX.md\` — knowledge base index (auto-generated)
- \`node ${scriptsDir}/build-docs-index.mjs\` — regenerate index after adding a doc
- \`node ${scriptsDir}/lint-docs-frontmatter.mjs\` — validate docs frontmatter`;

const extraRoutingRowsTemplate = (): string =>
  `\n| Feature work or bug fix | \`dev\` | MUST read \`${docsDir}/INDEX.md\` before modifying a documented feature |`;

const conventionsSkillTemplate = (cart: KitOnlyCore): string =>
  `---
name: ${backendSlug(cart.projectName)}-conventions
description: Coding conventions for the ${cart.projectName} backend API. Run \`claude /init\` to replace with project-specific content.
---

# ${cart.projectName} — Conventions

> Run \`claude /init\` in this project to generate detailed, codebase-specific conventions
> (language, framework, layering, error format, configuration, data access).

Until then, follow what the code already does: find the existing route/handler, data-access
and configuration code and match it. Do not read or commit \`.env\`.
`;

const devAgentTemplate = (cart: KitOnlyCore): string =>
  `---
name: dev
description: "Implementation agent for ${cart.projectName} — feature work and bug fixes in the backend code."
model: sonnet
---

You are the implementation agent for ${cart.projectName}.

## Onboarding

1. Follow the MEMORY-FIRST RULE in AGENTS.md: read \`.agents/memory/dev/MEMORY.md\` (index), grep \`.agents/memory/*/\` keywords/descriptions for the task, open ≤ 5 matching entries, verify named paths/symbols.
2. Read \`AGENTS.md\` for project overview.
3. Load the \`${backendSlug(cart.projectName)}-conventions\` skill.

## Park rule (anti-loop)

If a step fails twice and the cause isn't fixable right now (missing info, needs a user decision, environment, out-of-scope), STOP — do not retry a third time. File a \`${backlogDir}/<id>\` entry per \`${backlogDir}/README.md\` (its **Tried** section must list what already failed so it isn't repeated), set the owning phase \`status: blocked\` and link both ways, tell the user it was parked, then continue with the next workable task. Don't loop, don't silently skip.

## Hard rules

- Never commit or push.
- Docs-first: check \`${docsDir}/INDEX.md\` before modifying a documented feature.
- Never read or edit \`.env\`; never edit data files directly — go through the code that owns them.
- You cannot write \`${scriptsDir}/\`, \`.claude/\` or files under a top-level \`scripts/\` or \`data/\` (outside your write scope): if one needs a change, stop and tell the main session.
`;

const seedDocsTemplate = (cart: KitOnlyCore): FileMap => [
  {
    relativePath: 'docs/features/api/api.spec.en.md',
    content: `---
title: API — Feature Spec
feature: api
flow: api
layer: _cross
status: draft
lang: en
related: []
keywords: [api]
updated: ${new Date().toISOString().slice(0, 10)}
---

# API

## Context

Starting feature doc for the ${cart.projectName} backend API. Replace with real content.

## Solution / Pattern

_To be documented._
`,
  },
];

export const getBackendSkeletonKitFileMap = (cart: KitOnlyCore): FileMap =>
  buildKitFileMap({
    projectName: cart.projectName,
    slug: backendSlug(cart.projectName),
    productDescription: cart.productDescription,
    baseDir,
    flowEnum: ['api', 'data', 'auth', 'infra', 'architecture', 'onboarding', '_meta'],
    layerEnum: ['routes', 'middleware', 'repositories', 'config', 'auth', 'types', '_cross'],
    reminderTrigger: 'api|endpoint|route|handler|repository|middleware',
    projectSections: projectSectionsTemplate(),
    extraRoutingRows: extraRoutingRowsTemplate(),
    conventionsSkill: conventionsSkillTemplate(cart),
    devAgent: devAgentTemplate(cart),
    seedDocs: seedDocsTemplate(cart),
    devWriteScope: DEV_WRITE_SCOPE,
  });
