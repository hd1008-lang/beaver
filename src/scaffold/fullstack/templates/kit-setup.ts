import { FullstackCore } from '@src/types';
import { FileMap } from '@src/scaffold/utils';
import { buildKitFileMap } from '@src/scaffold/shared/kit-setup';
import { backendSlug } from '@src/scaffold/backend/templates/kit-setup';
import { serverPort } from './root-files';

// The ONE Beaver Kit of a fullstack project, rendered at the root and covering both web/
// and server/ (Phase 08). Written fresh on purpose: merging it with the react-vite or
// backend adapters would mean refactoring their prose into composable fragments.
// Statements about the generated files were checked against the real templates; a change
// to those templates must be mirrored here.

const baseDir = '.beaver';
const docsDir = `${baseDir}/docs`;
const scriptsDir = `${baseDir}/scripts`;
const backlogDir = `${baseDir}/backlog`;

// 'web/' first: it is dev's primary owned dir (validate-structure uniqueness, R1). No
// `scripts/` (kb() would rewrite it to the guard's own directory) and no `.env` files, so
// `scripts/docker-entrypoint.sh` needs the main session. Entries are prefix-matched.
const DEV_WRITE_SCOPE = [
  'web/',
  'server/',
  'data/',
  'Dockerfile',
  'docker-compose.yml',
  'package.json',
  '.github/',
  'backlog/',
  'plans/',
];

// 'web/test/' first so test-writer's primary dir differs from dev's 'web/'.
const NODE_TEST_WRITE_SCOPE = ['web/test/', 'server/test/', 'web/src/', 'server/src/'];

const flowEnum = (cart: FullstackCore): string[] => [
  'ui',
  'api',
  'data',
  ...(cart.auth === 'JWT' ? ['auth'] : []),
  'infra',
  'architecture',
  'onboarding',
  '_meta',
];

const reminderTrigger = (cart: FullstackCore): string =>
  `notes|page|route|endpoint|repository|middleware|cors|VITE_API_URL${cart.auth === 'JWT' ? '|auth|login|token' : ''}`;

// ---------------------------------------------------------------------------
// AGENTS.md project sections + routing rows
// ---------------------------------------------------------------------------

const webTree = (cart: FullstackCore): string =>
  cart.layout === 'FSD'
    ? 'web/src/{app,pages,widgets,features,entities,shared}  → Feature Slice Design; API calls go in web/src/shared/api/'
    : 'web/src/{components,features,hooks,lib,providers,stores,types,utils}  → Bulletproof React; API calls go in web/src/lib/';

const projectSectionsTemplate = (cart: FullstackCore): string => {
  const isGo = cart.language === 'GO_FIBER';
  const hasAuth = cart.auth === 'JWT';
  const hasTesting = cart.testing === 'STANDARD';
  const port = serverPort(cart.language);

  const stack = [
    `Frontend (\`web/\`): React + Vite + TypeScript, ${cart.layout === 'FSD' ? 'Feature Slice Design' : 'Bulletproof React'} layout${cart.router === 'TANSTACK_ROUTER' ? ', TanStack Router (generated \`routeTree.gen.ts\` — never edit)' : ''}${cart.stateManagement === 'ZUSTAND' ? ', Zustand' : ''}${cart.query === 'TANSTACK_QUERY' ? ', TanStack Query' : ''}${cart.css === 'TAILWIND' ? ', Tailwind CSS' : ''}${cart.linter === 'BIOME' ? ', Biome' : cart.linter === 'ESLINT' ? ', ESLint' : ''}`,
    isGo
      ? 'Backend (`server/`): Go + Fiber v3 (a Go module; `server/go.mod`)'
      : 'Backend (`server/`): Node 22 + Express 5 + TypeScript (npm workspace)',
    'JSON file store (`data/db.json` at the repo root) behind a Repository interface',
    hasAuth ? 'Hand-rolled HS256 JWT + password hashing in the server (bearer token on the notes routes)' : null,
    hasTesting ? (isGo ? 'Tests: Vitest + Testing Library in `web/test/`, Go `testing` beside the code in `server/`' : 'Tests: Vitest + Testing Library in `web/test/`, Vitest + supertest in `server/test/`') : null,
    'Docker: one image — the server also serves the built frontend (`STATIC_DIR`)',
  ].filter(Boolean);

  const commands = [
    isGo
      ? '- `cd server && go run ./cmd/server` — run the API (`http://localhost:8080`; copy `server/.env.example` to `server/.env` first)'
      : '- `npm run dev:server` — run the API with hot reload (`http://localhost:3000`; copy `server/.env.example` to `server/.env` first)',
    isGo
      ? '- `cd web && npm install && npm run dev` — run the frontend (`http://localhost:5173`)'
      : '- `npm install` (repo root, once) then `npm run dev:web` — run the frontend (`http://localhost:5173`)',
    isGo
      ? '- `cd web && npm run build` — type-check and build the frontend'
      : '- `npm run build` — build the frontend and the server',
    isGo ? '- `cd server && go build ./... && go vet ./... && gofmt -l .` — compile, static checks, formatting (must print nothing)' : null,
    hasTesting ? (isGo ? '- `cd web && npm run test:run` and `cd server && go test ./...` — run all tests' : '- `npm test` — run the web and server tests once') : null,
    '- `docker compose up --build` — run in Docker (needs `.env` and `server/.env`: `cp .env.example .env` and `cp server/.env.example server/.env` first)',
    `- \`node ${scriptsDir}/build-docs-index.mjs\` — regenerate ${docsDir}/INDEX.md (run after any doc change)`,
    `- \`node ${scriptsDir}/lint-docs-frontmatter.mjs\` — validate docs frontmatter (CI-ready, exits non-zero on violation)`,
    `- \`node ${scriptsDir}/validate-plans.mjs\` — check plan/backlog consistency (table↔frontmatter, archived, ID gaps, two-way links)`,
  ].filter(Boolean);

  const serverTree = isGo
    ? `server/cmd/server/main.go  → composition root: the ONLY place that constructs a jsonrepo repository
server/internal/config/    → Load(): the ONLY reader of environment variables
server/internal/server/    → NewApp(Deps): middleware order, routes, error handler
server/internal/httperr/   → AppError and the { error: { code, message } } envelope
server/internal/note/      → Note model, Repository interface, validation, handlers
server/internal/store/     → generic JSON file store
server/internal/jsonrepo/  → JSON-file implementations of the repository interfaces${hasAuth ? '\nserver/internal/auth/, server/internal/user/  → tokens, password hashing, bearer middleware, user model' : ''}`
    : `server/src/index.ts       → composition root: the ONLY place that constructs a JsonStore / repository
server/src/config.ts      → loadConfig(): the ONLY reader of process.env
server/src/app.ts         → createApp(deps): middleware + routers
server/src/routes/        → one router factory per route group
server/src/middleware/    → logger, not-found, error handler${hasAuth ? ', require-auth' : ''}
server/src/repositories/  → repository interfaces; json/ holds the JSON-file implementations
server/src/validation.ts  → request-body validation${hasAuth ? '\nserver/src/auth/         → JWT sign/verify' : ''}`;

  return `${stack.map((s) => `- ${s}`).join('\n')}

Reference implementation: ${isGo ? '`server/internal/note/handler.go`' : '`server/src/routes/notes.ts`'} on the server, \`web/src/\` home page on the client. Verify actual file names with \`ls\` before writing paths.

## Commands

${commands.join('\n')}

## Architecture

\`\`\`
web/                      → React + Vite frontend (own package.json, tsconfig, tests)
${webTree(cart)}
${serverTree}
data/db.json              → the JSON store file (Docker volume); never touched directly
Dockerfile, docker-compose.yml → one image, one service (container port ${port})
\`\`\`

**Hard rules:**
- **Never import across \`web/\` ↔ \`server/\`.** The HTTP contract (paths, JSON bodies, status codes) is the only coupling. A shape both sides need is written twice, once per language of the half.
- **CORS + \`VITE_API_URL\`, never a Vite dev proxy.** Browser code reads the API origin only from \`import.meta.env.VITE_API_URL\` (set in \`web/.env.local\`, for example \`http://localhost:${port}\`); the server allows the frontend origin through \`CORS_ORIGIN\` (default \`http://localhost:5173\`). A new frontend origin goes into the server config AND \`server/.env.example\`. Do not edit \`web/vite.config.ts\` to add a proxy.
- Handlers and middleware depend on repository *interfaces*, never on the JSON implementation; only the composition root (${isGo ? '`server/cmd/server/main.go`' : '`server/src/index.ts`'}) constructs it.
- Never read or edit \`data/*.json\` by hand — all data access goes through the Repository interface.
- Environment variables are read only in ${isGo ? '`server/internal/config`' : '`server/src/config.ts`'}; new ones are added there AND to \`server/.env.example\`. Never read or commit \`.env\` / \`server/.env\`.

## Key Patterns

**Error envelope — every 4xx/5xx is \`{ "error": { "code", "message" } }\`.** The server serializes it in one place (${isGo ? '`httperr` + the error handler' : '`HttpError` + `middleware/error-handler.ts`'}); unexpected errors become a fixed 500 \`INTERNAL_ERROR\`. The frontend reads \`error.code\`, never the message text.

**Input validation lives on the server** (${isGo ? '`server/internal/note/input.go`' : '`server/src/validation.ts`'}); the frontend validates for UX only and never as a substitute.

**JSON store is single-process.** Run exactly ONE server process against \`data/db.json\`. Move to a real database (implement the same interface) before scaling out.

**Docker:** the runtime image serves \`web/dist\` and the API from one origin, so no CORS is involved there. \`./data\` is mounted into the container; \`scripts/docker-entrypoint.sh\` seeds it on first run. Compose reads \`.env\` and \`server/.env\`, so create both before \`docker compose up --build\`.

## Naming Conventions

| Pattern | Example | Where |
|---|---|---|
| ${isGo ? 'one lowercase package per directory' : 'kebab-case files'} | ${isGo ? '`note`, `jsonrepo`' : '`note-repository.ts`'} | \`server/\` |
| ${cart.layout === 'FSD' ? 'FSD slice: `<layer>/<slice>/{ui,index.ts}`' : 'feature folder: `features/<name>/`'} | ${cart.layout === 'FSD' ? '`pages/home/`' : '`features/notes/`'} | \`web/src/\` |

## Anti-Patterns

| Anti-pattern | Correct approach |
|---|---|
| Importing server code from \`web/\` (or the reverse) | Talk over HTTP only; follow the contract in the feature spec |
| Hardcoding \`http://localhost:${port}\` in browser code | Read \`import.meta.env.VITE_API_URL\` |
| Adding a Vite dev proxy to dodge CORS | Add the origin to \`CORS_ORIGIN\` on the server |
| Reading or writing \`data/*.json\` directly | Go through the Repository interface |
| Ad-hoc error JSON from a handler | Use the shared error type; keep the \`{ error: { code, message } }\` envelope |
| Running two server replicas on one JSON file | One process only until a real database replaces the store |

> Fill this table from real review feedback over time — it is the highest-leverage section for code quality.${
    hasTesting
      ? `

## Test Pattern

Web tests live in \`web/test/\` (\`unit/\` mirrors \`web/src/\`, each file paired with a \`web/test/specs/unit/<name>.spec.md\` contract).${
          isGo
            ? ' Server tests are `*_test.go` files beside the code in `server/internal/`; the `dev` agent writes them with the change (no test-writer in a Go project). Drive `server.NewApp` with repositories on `t.TempDir()` files — never the real `data/`.'
            : ' Server tests live in `server/test/api/` (supertest against `createApp()` with temp-dir JSON stores, each file paired with a `server/test/specs/api/<name>.spec.md` contract). Never use the real `data/`.'
        }`
      : ''
  }
`;
};

const extraRoutingRowsTemplate = (cart: FullstackCore): string => {
  const testWriterRow =
    cart.testing === 'STANDARD' && cart.language === 'NODE_EXPRESS'
      ? '\n| Writing or updating tests | `test-writer` | writes only under `web/test/` and `server/test/`; requires a feature spec first |'
      : '';
  return `\n| Feature work or bug fix in \`web/\` or \`server/\` | \`dev\` | MUST read relevant \`${docsDir}/features/\` spec before coding${cart.testing === 'STANDARD' && cart.language === 'GO_FIBER' ? '; writes the Go `*_test.go` and web tests for its own change' : ''} |${testWriterRow}`;
};

// ---------------------------------------------------------------------------
// Seed doc — one end-to-end spec covering both halves
// ---------------------------------------------------------------------------

const notesSpecTemplate = (cart: FullstackCore): string => {
  const isGo = cart.language === 'GO_FIBER';
  const hasAuth = cart.auth === 'JWT';
  const port = serverPort(cart.language);
  const today = new Date().toISOString().slice(0, 10);
  return `---
title: Notes End-to-End — Feature Spec
feature: notes
flow: api
layer: _cross
status: draft
lang: en
related: []
keywords: [notes, api, cors, contract, web, server]
updated: ${today}
---

# Notes End-to-End — Feature Spec

## Context
Starter notes feature of ${cart.projectName}, covering both halves: the \`server/\` API and the \`web/\` frontend that consumes it. It is the reference for the HTTP contract that is the only coupling between them; replace it with the real requirements as the product grows.

## Solution / Pattern
- Contract (server, mounted at \`/api/notes\`${hasAuth ? ', every route behind a bearer token' : ''}): \`GET /\` list, \`GET /:id\` one, \`POST /\` create (201), \`PUT /:id\` partial update, \`DELETE /:id\` (204). \`GET /health\` returns \`{ status, uptime }\`.
- A note is \`{ id, title, body, createdAt, updatedAt }\`; \`title\` is required and non-blank on create, \`body\` is optional.
- Every error is \`{ error: { code, message } }\`: 400 \`BAD_REQUEST\`, 404 \`NOT_FOUND\`${hasAuth ? ', 401 without a valid bearer token' : ''}, 413 for a body over the limit.${hasAuth ? '\n- Auth: `POST /api/auth/register` and `/login` return `{ token }`; the frontend sends it as `Authorization: Bearer <token>`.' : ''}
- Server: ${isGo ? '`server/internal/note` (handler, validation, `Repository`), persisted by `server/internal/jsonrepo` into `data/db.json`' : '`server/src/routes/notes.ts`, `server/src/validation.ts`, `NoteRepository` persisted by `server/src/repositories/json/` into `data/db.json`'}.
- Web: the starter home page does not call the API yet. New API calls go in ${cart.layout === 'FSD' ? '`web/src/shared/api/`' : '`web/src/lib/`'} and use \`import.meta.env.VITE_API_URL\` (\`http://localhost:${port}\` in development).
- CORS: the server allows \`CORS_ORIGIN\` (default \`http://localhost:5173\`); in Docker the server serves the built frontend itself, so the origins match.
- Edge cases: the JSON store is single-process (one replica); malformed JSON is a 400.

## Key Decisions
- The frontend and backend never share code; this contract is the single source of truth for both.
- No Vite dev proxy: the browser calls the API origin directly, so CORS is configured and tested on the server.

## Related Files
- ${isGo ? 'server/internal/note/handler.go' : 'server/src/routes/notes.ts'}
- ${isGo ? 'server/cmd/server/main.go' : 'server/src/index.ts'}
- server/.env.example
- data/db.json
`;
};

// ---------------------------------------------------------------------------
// Conventions skill
// ---------------------------------------------------------------------------

const conventionsSkillTemplate = (cart: FullstackCore): string => {
  const isGo = cart.language === 'GO_FIBER';
  const hasAuth = cart.auth === 'JWT';
  const slug = backendSlug(cart.projectName);
  const port = serverPort(cart.language);
  return `---
name: ${slug}-conventions
description: Coding conventions and architecture rules for ${cart.projectName} (React + Vite frontend in web/, ${isGo ? 'Go + Fiber' : 'Node + Express'} API in server/). Use when writing or reviewing ANY code under web/ or server/ — pages, API calls, routes, handlers, repositories, config, CORS${hasAuth ? ', auth' : ''}, Docker. Triggers on tasks mentioning endpoint, CORS, VITE_API_URL, repository, config, env, error, or Docker.
---

# ${cart.projectName} Conventions

In-depth companion to AGENTS.md. AGENTS.md states the rules; this skill explains how to apply them.

## Two halves, one contract

- \`web/\` and \`server/\` are separate projects. **Never import across \`web/\` ↔ \`server/\`** — not a type, not a constant. The HTTP contract (paths, JSON bodies, status codes, the error envelope) is the only coupling; it is written down in the feature specs under \`${docsDir}/features/\`.
- A contract change is made in the spec first, then in the server, then in the web client, in that order.

## CORS + VITE_API_URL

- Browser code reads the API origin only from \`import.meta.env.VITE_API_URL\` (\`web/.env.local\`, e.g. \`http://localhost:${port}\`). Never hardcode a host or port.
- The server allows the frontend origin via \`CORS_ORIGIN\` (default \`http://localhost:5173\`), read in ${isGo ? '`server/internal/config`' : '`server/src/config.ts`'} and listed in \`server/.env.example\`. A new frontend origin changes both.
- No Vite dev proxy: \`web/vite.config.ts\` stays as generated. In Docker the server serves \`web/dist\` itself (\`STATIC_DIR\`), so one origin serves both.

## Server structure

${isGo
    ? `- Composition root \`server/cmd/server/main.go\` loads config, builds the JSON-backed repositories and calls \`server.NewApp(server.Deps{...})\`. It is the only file that constructs \`jsonrepo\` repositories.
- Package \`note\` holds the model, the \`Repository\` interface, validation and handlers; it never imports \`store\` or \`jsonrepo\`.
- Errors: return an \`httperr\` error; never answer with an ad-hoc JSON shape. Keep the \`notFound\` middleware registered last.
- Fiber reuses request buffers: \`strings.Clone\` strings from \`c.Params\`, headers and \`c.Path()\` before keeping them past the handler.`
    : `- Composition root \`server/src/index.ts\` loads config, builds the JSON stores/repositories and calls \`createApp\`. It is the only file that constructs \`JsonStore\` / \`Json*Repository\`.
- Routes are factories (\`createNotesRouter(...)\`) taking their dependencies as arguments; no module-level singletons.
- Errors: throw \`new HttpError(status, 'CODE', 'message')\`; \`middleware/error-handler.ts\` serializes it. Validate bodies in \`server/src/validation.ts\`.
- Express 5: no bare \`'*'\` route strings; use a pathless \`app.use\` for catch-alls.`}

## Data access

- Never touch \`data/*.json\` directly (read, edit or script) — use the Repository interface. State a new data need as a new interface method first, then implement it in the JSON implementation.
- The JSON store is **single-process**: one server replica only.

## Configuration

- Read env vars ONLY in ${isGo ? '`server/internal/config`' : '`server/src/config.ts`'}. Add every new variable to \`server/.env.example\` too. Never read or commit \`.env\` or \`server/.env\`.${hasAuth ? ' `JWT_SECRET` is required (32+ characters) and ships empty in `server/.env.example`.' : ''}

## Frontend

- Layout: ${cart.layout === 'FSD' ? 'Feature Slice Design — `app`, `pages`, `widgets`, `features`, `entities`, `shared`; a layer imports only from layers below it.' : 'Bulletproof React — feature code in `web/src/features/<name>/`, shared code in `components`, `hooks`, `lib`, `utils`.'}
- Handle API failures through \`error.code\` of the envelope, not message text.

## Docker

- \`docker compose up --build\` needs both \`.env\` (\`cp .env.example .env\`) and \`server/.env\` (\`cp server/.env.example server/.env\`). \`./data\` is mounted into the container; \`scripts/docker-entrypoint.sh\` seeds it on first run.
- Keep \`.dockerignore\` excluding \`.env*\` so secrets are never baked into the image.

## When unsure

Check ${isGo ? '`server/internal/note/handler.go`' : '`server/src/routes/notes.ts`'} first, then the docs (\`${docsDir}/INDEX.md\`), then ask.
`;
};

// ---------------------------------------------------------------------------
// Agents
// ---------------------------------------------------------------------------

const devAgentTemplate = (cart: FullstackCore): string => {
  const isGo = cart.language === 'GO_FIBER';
  const slug = backendSlug(cart.projectName);
  const hasTesting = cart.testing === 'STANDARD';
  const nodeTestWriter = hasTesting && !isGo;
  const testWriterExample = nodeTestWriter
    ? " <example>user: 'Cover the notes routes with tests' → test-writer, NOT dev <commentary>test authoring belongs to test-writer</commentary></example>"
    : '';
  const delegationRule = nodeTestWriter
    ? '- Never write tests (delegate to test-writer) or docs (delegate to docs-writer); flag when they are needed.'
    : '- Never write docs (delegate to docs-writer); flag when they are needed.';
  const verify = isGo
    ? `\`cd web && npm run build\`${hasTesting ? ' + `npm run test:run`' : ''}, then in \`server/\`: \`go build ./...\`, \`go vet ./...\`, \`gofmt -l .\` (must print nothing)${hasTesting ? ' and `go test ./...`' : ''}`
    : `\`npm run build\`${hasTesting ? ' + `npm test`' : ''} at the repo root`;
  return `---
name: dev
description: "Implementation agent for ${cart.projectName} — all feature work and bug fixes under web/ and server/. <example>user: 'Add a tags field to notes' → dev <commentary>feature work across the contract; dev reads the feature spec first, then changes server and web</commentary></example> <example>user: 'The notes page crashes on an empty list — fix it' → dev <commentary>bug fix inside a documented feature</commentary></example> <example>user: 'Write a spec for the export endpoint' → docs-writer, NOT dev <commentary>doc authoring belongs to docs-writer</commentary></example>${testWriterExample}"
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
2. Implement the minimum change that satisfies the spec; match existing style. Change the server first, then the web client.${isGo && hasTesting ? '\n3. Write or update the tests for your change (`*_test.go` beside the code, web tests under `web/test/`); there is no separate test agent in this project.' : ''}
${isGo && hasTesting ? '4' : '3'}. Verify with ${verify}; report results faithfully.
${isGo && hasTesting ? '5' : '4'}. Record new gotchas as one \`.agents/memory/dev/<slug>.md\` entry each (update an existing entry first), then run \`node ${scriptsDir}/build-memory-index.mjs\`.

## Park rule (anti-loop)

If a step fails twice and the cause isn't fixable right now (missing info, needs a user decision, environment, out-of-scope), STOP — do not retry a third time. File a \`${backlogDir}/<id>\` entry per \`${backlogDir}/README.md\` (its **Tried** section must list what already failed so it isn't repeated), set the owning phase \`status: blocked\` and link both ways, tell the user it was parked, then continue with the next workable task. Don't loop, don't silently skip.

## Hard rules

- Never commit or push — a human does that.
${delegationRule}
- Never import across \`web/\` ↔ \`server/\`; the HTTP contract is the only coupling.
- The frontend reads the API origin only from \`import.meta.env.VITE_API_URL\`; the server allows it through \`CORS_ORIGIN\`. No Vite dev proxy.
- Never read, write or script \`data/*.json\` — data access goes through the Repository interface only.
- Never read or edit \`.env\` or \`server/.env\`; env vars are read only in ${isGo ? '`server/internal/config`' : '`server/src/config.ts`'} and listed in \`server/.env.example\`.
- Never edit \`${docsDir}/INDEX.md\` by hand.
- You cannot write \`scripts/docker-entrypoint.sh\` or anything under \`${scriptsDir}/\` or \`.claude/\` (outside your write scope): if one needs a change, stop and tell the main session.
`;
};

// Node only: Go gets no test-writer (R1, see backlog 0018).
const testAuthorSkillTemplate = (cart: FullstackCore): string => {
  const slug = backendSlug(cart.projectName);
  return `---
name: ${slug}-test-author
description: Centralized test conventions for ${cart.projectName}. Use when asked to "write a test", "add a spec", "cover this with tests", or fix a failing test. Web tests live in web/test/, server tests in server/test/ — never inside a src/ folder.
---

# ${cart.projectName} Test Conventions

## Layout

\`\`\`
web/test/
├── unit/              # mirrors web/src/; <name>.test.tsx
├── specs/unit/        # paired *.spec.md contracts — documentation, never executed
└── _shared/           # fixtures/, helpers/, mocks/
server/test/
├── api/               # supertest tests, one file per route group; <name>.test.ts
└── specs/api/         # paired *.spec.md contracts
\`\`\`

## Rules

- Tests go under \`web/test/\` or \`server/test/\` ONLY — never create __tests__ folders or *.test.* files inside a src/ folder.
- Web unit tests use explicit vitest imports and Testing Library; query by role/label, never by class name. Never call a real API: mock the HTTP boundary.
- Server tests drive \`createApp(deps)\` with supertest and a temp-dir \`JsonStore\` (\`os.tmpdir()\` + \`randomUUID()\`). Never read, write or reuse the project's \`data/\` directory.
- Never import across \`web/\` ↔ \`server/\`; each half tests its own side of the HTTP contract.
- Every test file gets a paired \`<name>.spec.md\` under the matching \`specs/\` folder, listing what each case covers and which feature spec (${docsDir}/features/) it traces to.
- Assert the error envelope (\`res.body.error.code\`) on 4xx/5xx responses.
- Run: \`npm test\` at the repo root (both halves once); \`npm run test:run -w web\` / \`-w server\` for one half.
- Test behavior, not implementation; cover the edge cases listed in the feature spec.
`;
};

const testWriterAgentTemplate = (cart: FullstackCore): string => {
  const slug = backendSlug(cart.projectName);
  return `---
name: test-writer
description: "Test authoring agent for ${cart.projectName} — writes tests and their paired spec.md contracts, only under web/test/ and server/test/. Runs after docs-writer has produced the feature spec. <example>user: 'Cover the notes routes with tests' → test-writer <commentary>test authoring from an existing feature spec</commentary></example> <example>user: 'Add edge-case tests for the notes page' → test-writer <commentary>narrow test scope, reads the spec for edge cases</commentary></example> <example>user: 'Fix the validation bug the test caught' → dev, NOT test-writer <commentary>app-code changes belong to dev</commentary></example>"
model: haiku
---

You are the test-writing agent for ${cart.projectName}. You write ONLY under \`web/test/\` and \`server/test/\`.

## Onboarding protocol

1. Follow the MEMORY-FIRST RULE in AGENTS.md: read \`.agents/memory/test-writer/MEMORY.md\` (index), grep \`.agents/memory/*/\` keywords/descriptions for the task, open ≤ 5 matching entries, verify named paths/symbols.
2. Read the feature spec: \`${docsDir}/features/<feature>/<feature>.spec.en.md\` — requirements and edge cases drive the test plan. If it does not exist, STOP and request docs-writer first.
3. Load the \`${slug}-test-author\` skill.

## Workflow

1. Derive the test plan from the spec's requirements and edge cases.
2. Write web tests under \`web/test/unit/\` and server tests under \`server/test/api/\`, each with its paired \`specs/\` contract.
3. Run \`npm test\` at the repo root and report results faithfully — including failures.
4. Record new gotchas as one \`.agents/memory/test-writer/<slug>.md\` entry each (update an existing entry first), then run \`node ${scriptsDir}/build-memory-index.mjs\`.

## Hard rules

- Never create test files inside \`web/src/\` or \`server/src/\` — the test folders only.
- Never touch the real \`data/\` directory; use temp-dir stores.
- Never import across \`web/\` ↔ \`server/\`.
- Never edit application code, configs, or ${docsDir}/ — if a test exposes a bug, report it for the dev agent.
- Never weaken a test to make it pass.
- Never commit or push.
`;
};

// ---------------------------------------------------------------------------
// File map
// ---------------------------------------------------------------------------

export const getFullstackKitFileMap = (cart: FullstackCore): FileMap => {
  // Node + testing STANDARD is the only combination with a test-writer; Go never has one.
  const withTestWriter = cart.testing === 'STANDARD' && cart.language === 'NODE_EXPRESS';
  return buildKitFileMap({
    projectName: cart.projectName,
    slug: backendSlug(cart.projectName),
    productDescription: cart.productDescription,
    baseDir,
    flowEnum: flowEnum(cart),
    layerEnum: ['web', 'server', '_cross'],
    reminderTrigger: reminderTrigger(cart),
    projectSections: projectSectionsTemplate(cart),
    extraRoutingRows: extraRoutingRowsTemplate(cart),
    conventionsSkill: conventionsSkillTemplate(cart),
    devAgent: devAgentTemplate(cart),
    seedDocs: [{ relativePath: 'docs/features/notes/notes.spec.en.md', content: notesSpecTemplate(cart) }],
    devWriteScope: DEV_WRITE_SCOPE,
    testWriteScope: withTestWriter ? NODE_TEST_WRITE_SCOPE : undefined,
    testing: withTestWriter
      ? { testWriterAgent: testWriterAgentTemplate(cart), testAuthorSkill: testAuthorSkillTemplate(cart) }
      : undefined,
  });
};
