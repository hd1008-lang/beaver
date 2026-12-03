import { BackendCore } from '@src/types';
import { KitParams } from '@src/scaffold/shared/kit-setup';
import { goModTemplate } from './go/go-mod';

// Go + Fiber half of the backend Beaver Kit adapter (kit-setup.ts dispatches here).
// Only the pieces that differ from Node live here; flow enum, slug and baseDir stay in
// kit-setup.ts. Every statement below was checked against the real files in ./go/ and
// ./go-layout.ts, so a change to those templates must be mirrored here.
// Go emits NO test-writer agent and NO test-author skill, even with testing STANDARD
// (plans/backend-fullstack 00-overview R1): validate-structure requires a unique primary
// owned directory per agent and a Go test-writer would collide with dev on `internal/`.
// With testing on, dev writes the *_test.go files itself, beside the code.

export interface GoKitDirs {
  slug: string;
  docsDir: string;
  scriptsDir: string;
  backlogDir: string;
}

export type GoKitParts = Pick<
  KitParams,
  | 'layerEnum'
  | 'reminderTrigger'
  | 'projectSections'
  | 'extraRoutingRows'
  | 'conventionsSkill'
  | 'devAgent'
  | 'seedDocs'
  | 'devWriteScope'
>;

// Same discipline as Node: no `scripts/` (kb() would rewrite it to `.beaver/scripts/`
// and open the guard's own directory), no `.env`, no `data/` (data goes through the
// Repository). `scripts/docker-entrypoint.sh` therefore needs the main session. Entries
// are prefix-matched by the guard. `internal/` stays first (primary owned dir).
const GO_DEV_WRITE_SCOPE = [
  'internal/',
  'cmd/',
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

// Versions come from the go.mod template, so the kit text cannot drift from the pins.
const pins = (): { go: string; fiber: string; godotenv: string } => {
  const goMod = goModTemplate('example.com/app');
  const pick = (re: RegExp): string => {
    const m = re.exec(goMod);
    if (!m) throw new Error(`go.mod template has no match for ${re}`);
    return m[1];
  };
  return {
    go: pick(/^go (\d+\.\d+)/m),
    fiber: pick(/github\.com\/gofiber\/fiber\/v3 (v[\d.]+)/),
    godotenv: pick(/github\.com\/joho\/godotenv (v[\d.]+)/),
  };
};

const layerEnum = (cart: BackendCore): string[] => [
  'cmd',
  'config',
  'server',
  'httperr',
  'note',
  'store',
  'jsonrepo',
  ...(cart.auth === 'JWT' ? ['auth', 'user'] : []),
  '_cross',
];

const reminderTrigger = (cart: BackendCore): string =>
  `notes|handler|endpoint|repository|middleware|validation${cart.auth === 'JWT' ? '|auth|login|token' : ''}`;

// ---------------------------------------------------------------------------
// AGENTS.md project sections + routing rows
// ---------------------------------------------------------------------------

const projectSections = (cart: BackendCore, dirs: GoKitDirs): string => {
  const hasAuth = cart.auth === 'JWT';
  const hasTesting = cart.testing === 'STANDARD';
  const v = pins();
  const { docsDir, scriptsDir } = dirs;

  const stack = [
    `Go ${v.go}+, Fiber ${v.fiber} (v3), godotenv ${v.godotenv}`,
    'JSON file store (`data/db.json`) behind a `note.Repository` interface',
    hasAuth ? 'Hand-rolled HS256 JWT + PBKDF2-SHA256 password hashing on the Go standard library (`internal/auth`)' : null,
    hasTesting ? 'Go standard `testing` package, `*_test.go` files beside the code' : null,
  ].filter(Boolean);

  const commands = [
    '- `go run ./cmd/server` — run the server (`PORT`, default 8080; copy `.env.example` to `.env` first)',
    '- `go build ./...` — compile every package',
    '- `go vet ./...` — static checks',
    '- `gofmt -l .` — list unformatted files (must print nothing)',
    hasTesting ? '- `go test ./...` — run all tests' : null,
    '- `docker compose up --build` — run in Docker (needs a `.env`: `cp .env.example .env` first)',
    `- \`node ${scriptsDir}/build-docs-index.mjs\` — regenerate ${docsDir}/INDEX.md (run after any doc change)`,
    `- \`node ${scriptsDir}/lint-docs-frontmatter.mjs\` — validate docs frontmatter (CI-ready, exits non-zero on violation)`,
    `- \`node ${scriptsDir}/validate-plans.mjs\` — check plan/backlog consistency (table↔frontmatter, archived, ID gaps, two-way links)`,
  ].filter(Boolean);

  return `${stack.map((s) => `- ${s}`).join('\n')}

Entry point: \`cmd/server/main.go\` (loads config, binds the port, builds repositories, calls \`server.NewApp\`, serves). Reference implementation: \`internal/note/handler.go\` — consult it before adding routes. Verify actual file names with \`ls\` before writing paths.

## Commands

${commands.join('\n')}

The three \`node ${scriptsDir}/*.mjs\` commands are the Beaver Kit's own tooling and need Node.js installed; the API itself is pure Go.

## Architecture

\`\`\`
cmd/server/main.go        → composition root: the ONLY place that constructs a jsonrepo repository
internal/config/          → Load(): the ONLY reader of environment variables (and .env)
internal/server/          → NewApp(Deps): middleware order, routes, errorHandler, notFound, jsonBody
internal/httperr/         → AppError, Envelope and the BadRequest/NotFound constructors
internal/note/            → Note model, Repository interface, input validation, HTTP handlers
internal/store/           → generic JSON file store (Store[T]); knows nothing about notes
internal/jsonrepo/        → JSON-file implementations of the repository interfaces${hasAuth
    ? '\ninternal/auth/            → token sign/verify, password hashing, bearer middleware, register/login handler\ninternal/user/            → User model and its Repository interface'
    : ''}
\`\`\`

**Hard rules:**
- Handlers depend on repository *interfaces* (\`note.Repository\`), never on \`store\` or \`jsonrepo\`. Package \`note\` imports neither; \`jsonrepo\` imports \`note\`. Only \`cmd/server/main.go\` knows the JSON implementation, so a database swap changes that file alone.
- Never read or edit \`data/*.json\` by hand — all data access goes through the Repository interface.
- Environment variables are read only in \`internal/config\` (\`Load\`); never call \`os.Getenv\` anywhere else. New variables are added to \`config\` AND \`.env.example\`.
- Never read or commit \`.env\`; \`.env.example\` carries the variable names${hasAuth ? ' (\`JWT_SECRET\` ships empty on purpose)' : ''}.

## Key Patterns

**Error envelope — every 4xx/5xx is \`{ "error": { "code", "message" } }\`.** Return an \`*httperr.AppError\`; \`errorHandler\` in \`internal/server/middleware.go\` serializes it. Unexpected errors become a fixed 500 \`INTERNAL_ERROR\` without leaking internals.
\`\`\`go
return httperr.NotFound(fmt.Sprintf("Note %s not found", id))
\`\`\`

**Input validation lives in \`internal/note/input.go\`** (\`ParseCreate\` / \`ParseUpdate\`). Only the exact keys \`title\` and \`body\` are picked from the body; unknown keys never reach a repository. Invalid input is a 400 \`BAD_REQUEST\`.

**The request body goes through \`jsonBody\` first.** This middleware (\`internal/server/middleware.go\`) runs before every route: it rejects invalid JSON, unsupported charsets and content encodings, and a handler then reads plain JSON with \`c.Body()\`. Do not re-decode the encoding or bypass it.

**Fiber v3 traps:**
- Fiber reuses its request buffers: \`strings.Clone\` any string taken from \`c.Params\`, a header or \`c.Path()\` before keeping it beyond the handler (see \`paramID\` and \`auth.Middleware\`).
- \`c.Params\` leaves most percent escapes encoded: decode once with \`url.PathUnescape\` (\`paramID\` does).
- \`c.Body()\` reports a failure by writing a status and returning the error text as the body: check \`c.Response().StatusCode()\` after it, as \`jsonBody\` does.
- \`notFound\` is a pathless \`app.Use\` registered last, so an unknown route and a known path with the wrong method both answer 404 in the envelope.
- Import \`middleware/recover\` under an alias (\`recovermw\`): the package name shadows the \`recover\` builtin.

**JSON store is single-process.** \`store.Store\` serializes access with an in-process lock and an atomic temp-file rename. Run exactly ONE replica / process against a data file. Move to a real database (implement the same interface) before scaling out.

**Docker:** \`Dockerfile\` + \`docker-compose.yml\` mount \`./data\` into \`/app/data\`; \`scripts/docker-entrypoint.sh\` seeds it on first run. The container listens on 8080 (\`PORT\` in \`.env.example\`). Compose reads \`.env\` via \`env_file\`, so create it before \`docker compose up --build\`.

## Naming Conventions

| Pattern | Example | Where |
|---|---|---|
| one lowercase package per directory | \`note\`, \`jsonrepo\` | \`internal/\` |
| \`NewHandler(repo)\` + \`Register(r fiber.Router)\` | \`note.NewHandler(deps.Notes)\` | handler packages |
| interface \`Repository\` in the domain package, implementation \`jsonrepo.New<Name>Repository\` | \`note.Repository\` / \`jsonrepo.NewNoteRepository\` | \`internal/note/\`, \`internal/jsonrepo/\` |${hasTesting
    ? '\n| `<file>_test.go` beside the file it tests | `input_test.go` | same package directory |'
    : ''}

## Anti-Patterns

| Anti-pattern | Correct approach |
|---|---|
| Reading or writing \`data/*.json\` directly | Go through the Repository interface |
| \`os.Getenv\` outside \`internal/config\` | Add the field to \`config\` and \`.env.example\` |
| Importing \`store\` or \`jsonrepo\` from \`note\` or a handler | Depend on the interface; construct only in \`cmd/server/main.go\` |
| \`c.Status(400).JSON(fiber.Map{"message": ...})\` ad hoc | Return an \`httperr\` error; keep the \`{ "error": { "code", "message" } }\` envelope |
| Keeping a \`c.Params\` / header string past the handler without \`strings.Clone\` | Clone it first (Fiber reuses buffers) |
| Trusting the decoded body directly | Parse through \`ParseCreate\` / \`ParseUpdate\` |
| Running two replicas on one JSON file | One process only until a real database replaces the JSON store |

> Fill this table from real review feedback over time — it is the highest-leverage section for code quality.${hasTesting
    ? `

## Test Pattern

Tests are \`*_test.go\` files beside the code they cover (\`internal/config\`, \`internal/server\`, \`internal/note\`, \`internal/store\`${hasAuth ? ', \`internal/auth\`' : ''}). The \`dev\` agent writes them together with the change. Run them with \`go test ./...\`.

- Drive \`server.NewApp(server.Deps{...})\` with \`app.Test\` and repositories on \`t.TempDir()\` files — never the real \`data/\`.
- \`app.Test\` cannot show a 413 for a body over \`server.BodyLimit\` (the rejection happens below Fiber): test that over a real listener.
- \`config.Load\` calls \`godotenv\`, which sets process environment: call \`t.Setenv\` for each variable and \`t.Chdir(t.TempDir())\` first.`
    : ''}
`;
};

const extraRoutingRows = (cart: BackendCore, dirs: GoKitDirs): string =>
  `\n| Feature work or bug fix in \`internal/\` or \`cmd/\` | \`dev\` | MUST read relevant \`${dirs.docsDir}/features/\` spec before coding${cart.testing === 'STANDARD' ? '; writes the `*_test.go` files for its own change' : ''} |`;

// ---------------------------------------------------------------------------
// Seed doc — docs/features/notes/notes.spec.en.md
// ---------------------------------------------------------------------------

const notesSpec = (cart: BackendCore): string => {
  const hasAuth = cart.auth === 'JWT';
  const today = new Date().toISOString().slice(0, 10);
  return `---
title: Notes API — Feature Spec
feature: notes
flow: api
layer: note
status: draft
lang: en
related: []
keywords: [notes, handler, validation, repository, error-envelope]
updated: ${today}
---

# Notes API — Feature Spec

## Context
Starter notes API generated by the scaffold for ${cart.projectName}. It is the reference for the handler → repository → JSON store layering; replace it with the real requirements as the API grows.

## Solution / Pattern
- Handlers (\`internal/note/handler.go\`), mounted at \`/api/notes\`${hasAuth ? ', every route behind the bearer-token guard' : ''}:
  - \`GET /\` list, \`GET /:id\` one, \`POST /\` create (201), \`PUT /:id\` partial update, \`DELETE /:id\` (204).
- \`GET /health\` (\`internal/server/server.go\`) returns \`{ status, uptime }\`.
- A note is \`{ id, title, body, createdAt, updatedAt }\`. \`title\` is required and non-blank on create; \`body\` is an optional string. Update needs at least one of \`title\` / \`body\`; \`id\` and \`createdAt\` are never taken from input.
- Validation lives in \`internal/note/input.go\`; invalid input is a 400 \`BAD_REQUEST\`, an unknown id a 404 \`NOT_FOUND\`.
- Every error is \`{ error: { code, message } }\`, produced from \`httperr.AppError\` by \`errorHandler\` in \`internal/server/middleware.go\`.
- Persistence is the \`note.Repository\` interface; \`internal/jsonrepo/\` is the JSON-file implementation, constructed only in \`cmd/server/main.go\`.
${hasAuth ? '- Auth: \`POST /api/auth/register\` and \`/login\` return \`{ token }\`; notes routes answer 401 without a valid bearer token.\n' : ''}- Edge cases: the JSON store is single-process (one replica); malformed JSON is a 400, a body over 100 KiB a 413.

## Key Decisions
- The repository interface takes a context and returns \`note.ErrNotFound\` for an unknown id, so a database can replace the JSON store without touching handlers.

## Related Files
- internal/note/handler.go
- internal/note/input.go
- internal/note/repository.go
- cmd/server/main.go
`;
};

// ---------------------------------------------------------------------------
// Conventions skill
// ---------------------------------------------------------------------------

const conventionsSkill = (cart: BackendCore, dirs: GoKitDirs): string => {
  const hasAuth = cart.auth === 'JWT';
  const { slug, docsDir } = dirs;
  return `---
name: ${slug}-conventions
description: Coding conventions and architecture rules for ${cart.projectName} (Go + Fiber v3 API). Use when writing or reviewing ANY code under internal/ or cmd/ — handlers, middleware, repositories, config, validation${hasAuth ? ', auth' : ''}. Triggers on tasks mentioning handler, endpoint, repository, middleware, config, env, error, validation, or Docker.
---

# ${cart.projectName} Conventions

In-depth companion to AGENTS.md. AGENTS.md states the rules; this skill explains how to apply them.

## Structure

- Composition root: \`cmd/server/main.go\` — loads config, binds the port, builds the JSON-backed repositories, calls \`server.NewApp(server.Deps{...})\`, serves. It is the only file that constructs \`jsonrepo\` repositories.
- \`internal/server/server.go\` exports \`NewApp(deps)\` so tests and the composition root share one wiring path.
- Handlers are \`NewHandler(repo)\` values with a \`Register(r fiber.Router)\` method taking their dependencies as arguments — no package-level singletons.
- Package \`note\` holds the model, the \`Repository\` interface, validation and handlers. It never imports \`store\` or \`jsonrepo\`; \`jsonrepo\` imports \`note\`.

## Data access

- Never touch \`data/*.json\` directly (read, edit or script) — use the Repository interface. State a new data need as a new interface method first, then implement it in \`internal/jsonrepo/\`.
- The JSON store is **single-process**: an in-process lock plus atomic temp-file rename. One replica only; a second process writing the same file can lose updates.

## Errors and validation

- Every error response is \`{ "error": { "code", "message" } }\`. Return \`httperr.BadRequest(...)\`, \`httperr.NotFound(...)\` or \`httperr.New(status, "CODE", "message")\`; \`errorHandler\` serializes it. Never answer an error with an ad-hoc JSON shape.
- Validate request bodies in \`internal/note/input.go\`: pick the exact known keys only, reject wrong types with 400 \`BAD_REQUEST\`.
- Client-caused errors (malformed JSON, oversized body, bad media type) are already mapped to fixed 4xx messages — never echo a Go error string or stack to the client.

## Configuration

- Read environment variables ONLY in \`internal/config\` (\`Load\`). A bad value returns a clear error; \`main\` prints it and exits 1.
- Add every new variable to \`.env.example\` too. Never read or commit \`.env\`.${hasAuth ? ' `JWT_SECRET` is required (32+ characters) and ships empty in `.env.example`.' : ''}

## Fiber v3

- The body reaches handlers through the \`jsonBody\` middleware; read it with \`c.Body()\` and parse with \`ParseCreate\` / \`ParseUpdate\`.
- Fiber reuses request buffers: \`strings.Clone\` strings from \`c.Params\`, headers and \`c.Path()\` before keeping them past the handler.
- \`c.Params\` stays percent-encoded for most escapes: decode once with \`url.PathUnescape\` (\`paramID\`).
- \`notFound\` is a pathless \`app.Use\` registered last; keep it last so unknown routes get the 404 envelope.

## Docker

- \`docker compose up --build\` needs a \`.env\` (\`cp .env.example .env\`). \`./data\` is mounted at \`/app/data\`; \`scripts/docker-entrypoint.sh\` seeds it on first run and fixes ownership. The container listens on 8080.
- Keep \`.dockerignore\` excluding \`.env*\` so secrets are never baked into the image.

## When unsure

Check \`internal/note/handler.go\` first, then the docs (\`${docsDir}/INDEX.md\`), then ask.
`;
};

// ---------------------------------------------------------------------------
// Dev agent
// ---------------------------------------------------------------------------

const devAgent = (cart: BackendCore, dirs: GoKitDirs): string => {
  const hasTesting = cart.testing === 'STANDARD';
  const { slug, docsDir, scriptsDir, backlogDir } = dirs;
  const verify = `\`go build ./...\`, \`go vet ./...\`, \`gofmt -l .\` (must print nothing)${hasTesting ? ' and \`go test ./...\`' : ''}`;
  return `---
name: dev
description: "Implementation agent for ${cart.projectName} — all feature work and bug fixes under internal/ and cmd/. <example>user: 'Add a tags field to notes' → dev <commentary>feature work in internal/; dev reads the feature spec first, then implements</commentary></example> <example>user: 'POST /api/notes returns 500 on an empty body — fix it' → dev <commentary>bug fix inside a documented feature</commentary></example> <example>user: 'Write a spec for the export endpoint' → docs-writer, NOT dev <commentary>doc authoring belongs to docs-writer</commentary></example>"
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
2. Implement the minimum change that satisfies the spec; match existing style.${hasTesting ? '\n3. Write or update the `*_test.go` files for your change beside the code; there is no separate test agent in this project.' : ''}
${hasTesting ? '4' : '3'}. Verify with ${verify}; report results faithfully.
${hasTesting ? '5' : '4'}. Record new gotchas as one \`.agents/memory/dev/<slug>.md\` entry each (update an existing entry first), then run \`node ${scriptsDir}/build-memory-index.mjs\`.

## Park rule (anti-loop)

If a step fails twice and the cause isn't fixable right now (missing info, needs a user decision, environment, out-of-scope), STOP — do not retry a third time. File a \`${backlogDir}/<id>\` entry per \`${backlogDir}/README.md\` (its **Tried** section must list what already failed so it isn't repeated), set the owning phase \`status: blocked\` and link both ways, tell the user it was parked, then continue with the next workable task. Don't loop, don't silently skip.

## Hard rules

- Never commit or push — a human does that.
- Never write docs (delegate to docs-writer); flag when they are needed.
- Never read, write or script \`data/*.json\` — data access goes through the Repository interface only.
- Never read or edit \`.env\`; environment variables are read only in \`internal/config\` and listed in \`.env.example\`.
- Errors use \`httperr\` and the \`{ "error": { "code", "message" } }\` envelope; input validation lives in \`internal/note/input.go\`.
- Handlers depend on \`note.Repository\`, never on \`store\` or \`jsonrepo\`; only \`cmd/server/main.go\` constructs a repository.
- Never edit \`${docsDir}/INDEX.md\` by hand.
- You cannot write \`scripts/docker-entrypoint.sh\` or anything under \`${scriptsDir}/\` or \`.claude/\` (outside your write scope): if one needs a change, stop and tell the main session.
`;
};

export const goKitParts = (cart: BackendCore, dirs: GoKitDirs): GoKitParts => ({
  layerEnum: layerEnum(cart),
  reminderTrigger: reminderTrigger(cart),
  projectSections: projectSections(cart, dirs),
  extraRoutingRows: extraRoutingRows(cart, dirs),
  conventionsSkill: conventionsSkill(cart, dirs),
  devAgent: devAgent(cart, dirs),
  seedDocs: [{ relativePath: 'docs/features/notes/notes.spec.en.md', content: notesSpec(cart) }],
  devWriteScope: GO_DEV_WRITE_SCOPE,
});
