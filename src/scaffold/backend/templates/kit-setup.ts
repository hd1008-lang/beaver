import { BackendCore } from '@src/types';
import { FileMap } from '@src/scaffold/utils';
import { buildKitFileMap } from '@src/scaffold/shared/kit-setup';
import { backendPackageJsonTemplate } from './node/package-json';
import { goKitParts } from './kit-go';

// Backend-specific pieces of the Beaver Kit (AGENTS.md project sections, routing
// rows, conventions skill, dev agent, test-writer + test-author skill, seed doc).
// Project-agnostic pieces live in @src/scaffold/shared/kit-setup. This file holds the
// Node + Express params; the Go + Fiber params live in kit-go.ts (no test-writer for
// Go, see plans/backend-fullstack 00-overview R1).

// Lowercase, `_` -> `-`, no leading/trailing `-`; never empty (skill names and
// every path derived from it must stay valid for `MyAPI`, `_x`, `__`, `my-api`).
export const backendSlug = (projectName: string): string =>
  projectName.toLowerCase().replace(/_/g, '-').replace(/^-+|-+$/g, '') || 'app';

// Knowledge-base paths move under baseDir (see beaver-kit spec); scriptsDir feeds
// the command hints so they match buildKitFileMap's own kb()-prefixed scripts.
const baseDir = '.beaver';
const docsDir = `${baseDir}/docs`;
const scriptsDir = `${baseDir}/scripts`;
const backlogDir = `${baseDir}/backlog`;

// Deliberately NO `scripts/` (kb() would rewrite it to `.beaver/scripts/`, letting
// dev edit the guard itself), NO `.env` (secrets) and NO `data/` (the JSON store is
// reached only through the Repository interface). `scripts/docker-entrypoint.sh`
// therefore needs the main session. Entries are prefix-matched by the guard.
const NODE_DEV_WRITE_SCOPE = [
  'src/',
  'test/',
  'package.json',
  'package-lock.json',
  'tsconfig.json',
  'vitest.config.ts',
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

const NODE_TEST_WRITE_SCOPE = ['test/'];

const layerEnum = (cart: BackendCore): string[] => [
  'routes',
  'middleware',
  'repositories',
  'config',
  'types',
  ...(cart.auth === 'JWT' ? ['auth'] : []),
  '_cross',
];

const flowEnum = (cart: BackendCore): string[] => [
  'api',
  'data',
  ...(cart.auth === 'JWT' ? ['auth'] : []),
  'infra',
  'architecture',
  'onboarding',
  '_meta',
];

const reminderTrigger = (cart: BackendCore): string =>
  `notes|route|endpoint|repository|middleware|validation${cart.auth === 'JWT' ? '|auth|login|token' : ''}`;

// Pins come from the generated package.json so the kit text can never drift from it.
const pinned = (cart: BackendCore): Record<string, string> => {
  const pkg = JSON.parse(backendPackageJsonTemplate(cart)) as {
    dependencies: Record<string, string>;
    devDependencies: Record<string, string>;
  };
  return { ...pkg.dependencies, ...pkg.devDependencies };
};

// ---------------------------------------------------------------------------
// AGENTS.md project sections + routing rows
// ---------------------------------------------------------------------------

const projectSectionsTemplate = (cart: BackendCore): string => {
  const hasAuth = cart.auth === 'JWT';
  const hasTesting = cart.testing === 'STANDARD';
  const v = pinned(cart);

  const stack = [
    `Node 22, TypeScript ${v.typescript}, Express ${v.express} (CommonJS output, run in dev with tsx ${v.tsx})`,
    'JSON file store (`data/db.json`) behind a `NoteRepository` interface',
    hasAuth ? 'Hand-rolled HS256 JWT + scrypt password hashing on `node:crypto` (`src/auth/jwt.ts`)' : null,
    hasTesting ? `Vitest ${v.vitest} + supertest ${v.supertest}` : null,
  ].filter(Boolean);

  const commands = [
    '- `npm run dev` — run with hot reload (`tsx watch src/index.ts`)',
    '- `npm run build` — type-check and compile to `dist/`',
    '- `npm start` — run the compiled build',
    hasTesting ? '- `npm run test:run` — run the API tests once (`npm test` for watch)' : null,
    '- `docker compose up --build` — run in Docker (needs a `.env`: `cp .env.example .env` first)',
    `- \`node ${scriptsDir}/build-docs-index.mjs\` — regenerate ${docsDir}/INDEX.md (run after any doc change)`,
    `- \`node ${scriptsDir}/lint-docs-frontmatter.mjs\` — validate docs frontmatter (CI-ready, exits non-zero on violation)`,
    `- \`node ${scriptsDir}/validate-plans.mjs\` — check plan/backlog consistency (table↔frontmatter, archived, ID gaps, two-way links)`,
  ].filter(Boolean);

  return `${stack.map((s) => `- ${s}`).join('\n')}

Entry point: \`src/index.ts\` (loads config, builds repositories, calls \`createApp\`, listens). Reference implementation: \`src/routes/notes.ts\` — consult it before adding routes. Verify actual file names with \`ls\` before writing paths.

## Commands

${commands.join('\n')}

## Architecture

\`\`\`
src/index.ts          → composition root: the ONLY place that constructs a JsonStore / repository
src/app.ts            → createApp(deps): middleware + routers (exported so tests drive it without a port)
src/config.ts         → loadConfig(): the ONLY reader of process.env
src/errors.ts         → HttpError(status, code, message)
src/validation.ts     → request-body parsing/validation for the notes routes
src/types.ts          → shared domain types (Note, NoteInput)
src/routes/           → one router factory per route group (createXRouter(deps))
src/middleware/       → request-logger, not-found, error-handler${hasAuth ? ', require-auth' : ''}
src/repositories/     → repository interfaces; json/ holds the JSON-file implementations
${hasAuth ? 'src/auth/            → JWT sign/verify\n' : ''}\`\`\`

**Hard rules:**
- Routes and middleware depend on repository *interfaces* (\`src/repositories/*.ts\`), never on \`json/\`. Only \`src/index.ts\` knows the JSON implementation, so a database swap changes that file alone.
- Never read or edit \`data/*.json\` by hand — all data access goes through the Repository interface.
- Configuration comes only from \`src/config.ts\` (\`loadConfig\`); never read \`process.env\` anywhere else. New env vars are added to \`loadConfig\` AND \`.env.example\`.
- Never read or commit \`.env\`; \`.env.example\` carries the variable names${hasAuth ? ' (the JWT secret ships empty on purpose)' : ''}.

## Key Patterns

**Error envelope — every 4xx/5xx is \`{ error: { code, message } }\`.** Throw \`HttpError\`; \`middleware/error-handler.ts\` serializes it. Unexpected errors become a fixed 500 \`INTERNAL_ERROR\` without leaking internals.
\`\`\`ts
throw new HttpError(404, 'NOT_FOUND', \`Note \${id} not found\`);
\`\`\`

**Input validation lives in \`src/validation.ts\`.** Pick only known fields from the body (unknown keys such as \`id\` never reach a repository) and throw \`HttpError(400, 'BAD_REQUEST', …)\`.

**Async route handlers forward errors:** \`try { … } catch (err) { next(err); }\`. Express 5 forwards a rejected promise too, but keep the explicit form for consistency.

**Express 5 notes:**
- A bare \`'*'\` route string throws at startup (path-to-regexp v8). For a catch-all use a pathless \`app.use((req, res, next) => …)\`, as \`src/app.ts\` does for the optional SPA fallback and \`not-found\`.
- \`app.listen\` reports errors (e.g. EADDRINUSE) to its callback instead of throwing — check the \`err\` argument there, as \`src/index.ts\` does.

**JSON store is single-process.** \`JsonStore\` serializes writes with an in-process mutex and an atomic temp-file rename. Run exactly ONE replica / process against a data file. Move to a real database (implement the same interface) before scaling out.

**Docker:** \`Dockerfile\` + \`docker-compose.yml\` mount \`./data\` into \`/app/data\`; \`scripts/docker-entrypoint.sh\` seeds it on first run. Compose reads \`.env\` via \`env_file\`, so create it before \`docker compose up --build\`.

## Naming Conventions

| Pattern | Example | Where |
|---|---|---|
| kebab-case files | \`note-repository.ts\`, \`error-handler.ts\` | all of \`src/\` |
| \`create<Name>Router(deps)\` | \`createNotesRouter(notes)\` | \`src/routes/\` |
| interface \`<Name>Repository\`, implementation \`Json<Name>Repository\` | \`NoteRepository\` / \`JsonNoteRepository\` | \`src/repositories/\`, \`src/repositories/json/\` |

## Anti-Patterns

| Anti-pattern | Correct approach |
|---|---|
| Reading or writing \`data/*.json\` directly | Go through the Repository interface |
| \`process.env.X\` outside \`src/config.ts\` | Add the field to \`loadConfig\` and \`.env.example\` |
| Importing \`repositories/json/*\` from a route or middleware | Depend on the interface; construct only in \`src/index.ts\` |
| \`res.status(400).json({ message })\` ad hoc | Throw \`HttpError\`; keep the \`{ error: { code, message } }\` envelope |
| Trusting \`req.body\` fields directly | Parse through \`src/validation.ts\` |
| \`app.get('*', …)\` | Pathless \`app.use\` middleware (Express 5) |
| Running two replicas on one JSON file | One process only until a real database replaces the JSON store |

> Fill this table from real review feedback over time — it is the highest-leverage section for code quality.${hasTesting
    ? `

## Centralized Test Pattern

All test code lives in the top-level \`test/\` folder — never inside \`src/\`:

\`\`\`
test/
├── README.md          # conventions + how to run
├── api/               # supertest tests, one file per route group; *.test.ts
├── specs/api/         # paired human-readable *.spec.md contracts — documentation, never executed
└── tsconfig.json
\`\`\`

Tests drive \`createApp()\` with temp-dir JSON stores — never the real \`data/\`. Every test file has a paired \`test/specs/api/<name>.spec.md\`. See \`test/README.md\`.`
    : ''}
`;
};

const extraRoutingRowsTemplate = (cart: BackendCore): string => {
  const testWriterRow =
    cart.testing === 'STANDARD'
      ? '\n| Writing or updating tests | `test-writer` | writes only under `test/`; requires a feature spec first |'
      : '';
  return `\n| Feature work or bug fix in \`src/\` | \`dev\` | MUST read relevant \`${docsDir}/features/\` spec before coding |${testWriterRow}`;
};

// ---------------------------------------------------------------------------
// Seed doc — docs/features/notes/notes.spec.en.md
// ---------------------------------------------------------------------------

const notesSpecTemplate = (cart: BackendCore): string => {
  const hasAuth = cart.auth === 'JWT';
  const today = new Date().toISOString().slice(0, 10);
  return `---
title: Notes API — Feature Spec
feature: notes
flow: api
layer: routes
status: draft
lang: en
related: []
keywords: [notes, routes, validation, repository, error-envelope]
updated: ${today}
---

# Notes API — Feature Spec

## Context
Starter notes API generated by the scaffold for ${cart.projectName}. It is the reference for the routes → repository → JSON store layering; replace it with the real requirements as the API grows.

## Solution / Pattern
- Routes (\`src/routes/notes.ts\`), mounted at \`/api/notes\`${hasAuth ? ', every route behind the bearer-token guard' : ''}:
  - \`GET /\` list, \`GET /:id\` one, \`POST /\` create (201), \`PUT /:id\` partial update, \`DELETE /:id\` (204).
- \`GET /health\` (\`src/routes/health.ts\`) returns \`{ status, uptime }\`.
- A note is \`{ id, title, body, createdAt, updatedAt }\`. \`title\` is required and non-blank on create; \`body\` is an optional string. Update needs at least one of \`title\` / \`body\`; \`id\` and \`createdAt\` are never taken from input.
- Validation lives in \`src/validation.ts\`; invalid input is a 400 \`BAD_REQUEST\`, an unknown id a 404 \`NOT_FOUND\`.
- Every error is \`{ error: { code, message } }\`, produced by \`HttpError\` and \`src/middleware/error-handler.ts\`.
- Persistence is the \`NoteRepository\` interface; \`src/repositories/json/\` is the JSON-file implementation, constructed only in \`src/index.ts\`.
${hasAuth ? '- Auth: \`POST /api/auth/register\` and \`/login\` return \`{ token }\`; notes routes answer 401 without a valid bearer token.\n' : ''}- Edge cases: the JSON store is single-process (one replica); malformed JSON is a 400, a body over 100kb a 413.

## Key Decisions
- Repository interface is async and returns \`null\` for not-found, so a database can replace the JSON store without touching routes.

## Related Files
- src/routes/notes.ts
- src/validation.ts
- src/repositories/note-repository.ts
- src/index.ts
`;
};

// ---------------------------------------------------------------------------
// Conventions skill
// ---------------------------------------------------------------------------

const conventionsSkillTemplate = (cart: BackendCore): string => {
  const slug = backendSlug(cart.projectName);
  const hasAuth = cart.auth === 'JWT';
  return `---
name: ${slug}-conventions
description: Coding conventions and architecture rules for ${cart.projectName} (Node + Express API). Use when writing or reviewing ANY code under src/ — routes, middleware, repositories, config, validation${hasAuth ? ', auth' : ''}. Triggers on tasks mentioning route, endpoint, repository, middleware, config, env, error, validation, or Docker.
---

# ${cart.projectName} Conventions

In-depth companion to AGENTS.md. AGENTS.md states the rules; this skill explains how to apply them.

## Structure

- Composition root: \`src/index.ts\` — loads config, builds the JSON stores/repositories, calls \`createApp\`, listens. It is the only file that constructs \`JsonStore\` / \`Json*Repository\`.
- \`src/app.ts\` exports \`createApp(deps)\` so tests (and the composition root) share one wiring path.
- Routes are factories (\`createNotesRouter(notes${hasAuth ? ', jwtSecret' : ''})\`) taking their dependencies as arguments — no module-level singletons.

## Data access

- Never touch \`data/*.json\` directly (read, edit or script) — use the Repository interface. State a new data need as a new interface method first, then implement it in \`src/repositories/json/\`.
- The JSON store is **single-process**: an in-process mutex plus atomic temp-file rename. One replica only; a second process writing the same file can lose updates.

## Errors and validation

- Every error response is \`{ error: { code, message } }\`. Throw \`new HttpError(status, 'CODE', 'message')\`; \`middleware/error-handler.ts\` serializes it. Never answer an error with an ad-hoc JSON shape.
- Validate request bodies in \`src/validation.ts\`: pick known fields only, reject wrong types with 400 \`BAD_REQUEST\`.
- Client-caused errors (malformed JSON, oversized body) are already mapped to fixed 4xx messages — never echo \`err.message\` or a stack to the client.

## Configuration

- Read env vars ONLY in \`src/config.ts\` (\`loadConfig\`). A bad value must throw a clear startup error (\`src/index.ts\` prints it and exits 1).
- Add every new variable to \`.env.example\` too. Never read or commit \`.env\`.${hasAuth ? ' The JWT secret is required (32+ characters) and ships empty in \`.env.example\`.' : ''}

## Express 5

- No bare \`'*'\` route strings (path-to-regexp v8 throws at startup); use a pathless \`app.use\` middleware for catch-alls.
- \`app.listen\` hands errors (EADDRINUSE) to its callback — handle them there.

## Docker

- \`docker compose up --build\` needs a \`.env\` (\`cp .env.example .env\`). \`./data\` is mounted at \`/app/data\`; \`scripts/docker-entrypoint.sh\` seeds it on first run and fixes ownership.
- Keep \`.dockerignore\` excluding \`.env*\` so secrets are never baked into the image.

## When unsure

Check \`src/routes/notes.ts\` first, then the docs (\`${docsDir}/INDEX.md\`), then ask.
`;
};

// ---------------------------------------------------------------------------
// Agents
// ---------------------------------------------------------------------------

const devAgentTemplate = (cart: BackendCore): string => {
  const slug = backendSlug(cart.projectName);
  const hasTesting = cart.testing === 'STANDARD';
  const testWriterExample = hasTesting
    ? " <example>user: 'Cover the notes routes with tests' → test-writer, NOT dev <commentary>test authoring belongs to test-writer</commentary></example>"
    : '';
  const delegationRule = hasTesting
    ? '- Never write tests (delegate to test-writer) or docs (delegate to docs-writer); flag when they are needed.'
    : '- Never write docs (delegate to docs-writer); flag when they are needed.';
  return `---
name: dev
description: "Implementation agent for ${cart.projectName} — all feature work and bug fixes under src/. <example>user: 'Add a tags field to notes' → dev <commentary>feature work in src/; dev reads the feature spec first, then implements</commentary></example> <example>user: 'POST /api/notes returns 500 on an empty body — fix it' → dev <commentary>bug fix inside a documented feature</commentary></example> <example>user: 'Write a spec for the export endpoint' → docs-writer, NOT dev <commentary>doc authoring belongs to docs-writer</commentary></example>${testWriterExample}"
model: sonnet
---

You are the implementation agent for ${cart.projectName}.

## Onboarding protocol (in order, before any code)

1. Follow the MEMORY-FIRST RULE in AGENTS.md: read \`.agents/memory/dev/MEMORY.md\` (index), grep \`.agents/memory/*/\` keywords/descriptions for the task, open ≤ 5 matching entries, verify named paths/symbols.
2. Read \`${docsDir}/INDEX.md\` and the relevant \`${docsDir}/features/<feature>/\` spec for the task.
3. Load the \`${slug}-conventions\` skill for layer rules and patterns.
4. Read the code under change.

If no relevant feature spec exists, STOP and tell the user to run the docs-writer agent first.

## Workflow

1. State assumptions and success criteria.
2. Implement the minimum change that satisfies the spec; match existing style.
3. Verify (\`npm run build\`${hasTesting ? ' + \`npm run test:run\`' : ''}); report results faithfully.
4. Record new gotchas as one \`.agents/memory/dev/<slug>.md\` entry each (update an existing entry first), then run \`node ${scriptsDir}/build-memory-index.mjs\`.

## Park rule (anti-loop)

If a step fails twice and the cause isn't fixable right now (missing info, needs a user decision, environment, out-of-scope), STOP — do not retry a third time. File a \`${backlogDir}/<id>\` entry per \`${backlogDir}/README.md\` (its **Tried** section must list what already failed so it isn't repeated), set the owning phase \`status: blocked\` and link both ways, tell the user it was parked, then continue with the next workable task. Don't loop, don't silently skip.

## Hard rules

- Never commit or push — a human does that.
${delegationRule}
- Never read, write or script \`data/*.json\` — data access goes through the Repository interface only.
- Never read or edit \`.env\`; env vars are read only in \`src/config.ts\` and listed in \`.env.example\`.
- Errors use \`HttpError\` and the \`{ error: { code, message } }\` envelope; input validation lives in \`src/validation.ts\`.
- Never edit \`${docsDir}/INDEX.md\` by hand.
- You cannot write \`scripts/docker-entrypoint.sh\` or anything under \`${scriptsDir}/\` or \`.claude/\` (outside your write scope): if one needs a change, stop and tell the main session.
`;
};

const testAuthorSkillTemplate = (cart: BackendCore): string => {
  const slug = backendSlug(cart.projectName);
  const hasAuth = cart.auth === 'JWT';
  return `---
name: ${slug}-test-author
description: Centralized test conventions for ${cart.projectName}. Use when asked to "write a test", "add a spec", "cover this route with tests", or fix a failing test. All test code lives under test/ — never inside src/.
---

# ${cart.projectName} Test Conventions

## Layout

\`\`\`
test/
├── README.md          # conventions + how to run
├── api/               # supertest tests, one file per route group; <name>.test.ts
├── specs/api/         # paired *.spec.md contracts — documentation, never executed
└── tsconfig.json
\`\`\`

## Rules

- Tests go under \`test/\` ONLY — never create __tests__ folders or *.test.* files inside src/.
- Tests import from \`../../src/...\` with explicit vitest imports (\`import { describe, it, expect } from 'vitest'\`) and drive \`createApp(deps)\` with supertest — no port is bound.
- Each test builds its own \`JsonStore\` against a temp-dir file (\`os.tmpdir()\` + \`randomUUID()\`), passed into the repositories. Never read, write or reuse the project's \`data/\` directory.
- Every test file gets a paired contract: \`test/specs/api/<name>.spec.md\` listing what each case covers and which feature spec (${docsDir}/features/) it traces to.
- Assert the error envelope (\`res.body.error.code\`) on 4xx/5xx responses.${hasAuth ? '\n- Notes routes need a bearer token: register a user in the test and send \`Authorization: Bearer <token>\` (see \`test/api/notes.test.ts\`).' : ''}
- Run: \`npm run test:run\` (CI) / \`npm test\` (watch). \`vitest.config.ts\` only picks up \`test/api/**/*.test.ts\`.
- Test behavior, not implementation; cover the edge cases listed in the feature spec.
`;
};

const testWriterAgentTemplate = (cart: BackendCore): string => {
  const slug = backendSlug(cart.projectName);
  return `---
name: test-writer
description: "Test authoring agent for ${cart.projectName} — writes tests and their paired spec.md contracts, only under test/. Runs after docs-writer has produced the feature spec. <example>user: 'Cover the notes routes with tests' → test-writer <commentary>test authoring from an existing feature spec</commentary></example> <example>user: 'Add edge-case tests for note validation' → test-writer <commentary>narrow test scope, reads the spec for edge cases</commentary></example> <example>user: 'Fix the validation bug the test caught' → dev, NOT test-writer <commentary>app-code changes belong to dev</commentary></example>"
model: haiku
---

You are the test-writing agent for ${cart.projectName}. You write ONLY under \`test/\`.

## Onboarding protocol

1. Follow the MEMORY-FIRST RULE in AGENTS.md: read \`.agents/memory/test-writer/MEMORY.md\` (index), grep \`.agents/memory/*/\` keywords/descriptions for the task, open ≤ 5 matching entries, verify named paths/symbols.
2. Read the feature spec: \`${docsDir}/features/<feature>/<feature>.spec.en.md\` — requirements and edge cases drive the test plan. If it does not exist, STOP and request docs-writer first.
3. Load the \`${slug}-test-author\` skill and \`test/README.md\`.

## Workflow

1. Derive the test plan from the spec's requirements and edge cases.
2. Write tests under \`test/api/\` (vitest + supertest, one \`<name>.test.ts\` per route group), each with its own temp-dir JSON store.
3. Write the paired contract at \`test/specs/api/<name>.spec.md\`: what each case covers, which feature spec it traces to.
4. Run \`npm run test:run\` and report results faithfully — including failures.
5. Record new gotchas as one \`.agents/memory/test-writer/<slug>.md\` entry each (update an existing entry first), then run \`node ${scriptsDir}/build-memory-index.mjs\`.

## Hard rules

- Never create test files inside \`src/\` — \`test/\` only.
- Never touch the real \`data/\` directory; use temp-dir stores.
- Never edit application code, configs, or ${docsDir}/ — if a test exposes a bug, report it for the dev agent.
- Never weaken a test to make it pass.
- Never commit or push.
`;
};

// ---------------------------------------------------------------------------
// File map
// ---------------------------------------------------------------------------

export const getBackendKitFileMap = (cart: BackendCore): FileMap => {
  if (cart.language === 'GO_FIBER') {
    // Go emits no test-writer / test-author skill, whatever cart.testing says (R1).
    return buildKitFileMap({
      projectName: cart.projectName,
      slug: backendSlug(cart.projectName),
      productDescription: cart.productDescription,
      baseDir,
      flowEnum: flowEnum(cart),
      ...goKitParts(cart, { slug: backendSlug(cart.projectName), docsDir, scriptsDir, backlogDir }),
    });
  }
  const hasTesting = cart.testing === 'STANDARD';
  return buildKitFileMap({
    projectName: cart.projectName,
    slug: backendSlug(cart.projectName),
    productDescription: cart.productDescription,
    baseDir,
    flowEnum: flowEnum(cart),
    layerEnum: layerEnum(cart),
    reminderTrigger: reminderTrigger(cart),
    projectSections: projectSectionsTemplate(cart),
    extraRoutingRows: extraRoutingRowsTemplate(cart),
    conventionsSkill: conventionsSkillTemplate(cart),
    devAgent: devAgentTemplate(cart),
    seedDocs: [{ relativePath: 'docs/features/notes/notes.spec.en.md', content: notesSpecTemplate(cart) }],
    devWriteScope: NODE_DEV_WRITE_SCOPE,
    testWriteScope: hasTesting ? NODE_TEST_WRITE_SCOPE : undefined,
    testing: hasTesting
      ? {
          testWriterAgent: testWriterAgentTemplate(cart),
          testAuthorSkill: testAuthorSkillTemplate(cart),
        }
      : undefined,
  });
};
