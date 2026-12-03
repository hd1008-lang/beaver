import { BackendCore } from '@src/types';
import { GO_SECRET_OPENSSL, GO_SECRET_POWERSHELL } from './secret-instructions';

const nodeReadmeTemplate = (cart: BackendCore): string => {
  const hasAuth = cart.auth === 'JWT';
  const hasTesting = cart.testing === 'STANDARD';

  return `# ${cart.projectName}

${cart.productDescription || 'A Node + Express backend API, scaffolded by beaver.'}

## Stack

- Node + Express + TypeScript
- JSON file store (\`data/db.json\`) behind a Repository interface${hasAuth ? '\n- JWT authentication (hand-rolled on node:crypto — see src/auth/jwt.ts)' : ''}
${hasTesting ? '- Vitest + supertest for API tests\n' : ''}
## Getting started

\`\`\`bash
cp .env.example .env
npm install
npm run dev
\`\`\`
${hasAuth
  ? `
Set \`JWT_SECRET\` in \`.env\` before starting — the server refuses to boot without a
random value of at least 32 characters. Generate one with:

\`\`\`bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
\`\`\`
`
  : ''}
## Scripts

- \`npm run dev\` — run with hot reload
- \`npm run build\` — compile to \`dist/\`
- \`npm start\` — run the compiled build
${hasTesting ? '- `npm test` / `npm run test:run` — API tests (watch / single run)\n' : ''}
## Docker

Compose reads \`.env\`, so create it first (skip if you already did):

\`\`\`bash
cp .env.example .env
docker compose up --build
\`\`\`${hasAuth ? '\n\nSet `JWT_SECRET` in `.env` before the first run (see above).' : ''}

## Database limitation

The JSON file store (\`src/repositories/json/\`) is **single-process only** — it
serializes writes with an in-process mutex and an atomic rename, which protects
against corruption from concurrent requests within one process, but not against
multiple replicas writing the same file. Run exactly one replica. Swapping in a
real database later (e.g. MySQL) means implementing the same \`NoteRepository\`
interface against it and changing the construction in \`src/index.ts\` — no route
or middleware code needs to change.
`;
};

const goReadmeTemplate = (cart: BackendCore): string => {
  const hasAuth = cart.auth === 'JWT';
  const hasTesting = cart.testing === 'STANDARD';

  return `# ${cart.projectName}

${cart.productDescription || 'A Go + Fiber backend API, scaffolded by beaver.'}

## Stack

- Go 1.26+ and Fiber v3
- JSON file store (\`data/db.json\`) behind a Repository interface${hasAuth ? '\n- JWT authentication (HS256 and PBKDF2 from the Go standard library — see internal/auth/)' : ''}
${hasTesting ? '- Go standard `testing` package + `net/http/httptest` for API tests\n' : ''}
## Getting started

Requires Go 1.26 or newer. The server listens on \`PORT\` (default 8080).

\`\`\`bash
cp .env.example .env
go run ./cmd/server
\`\`\`
${hasAuth
  ? `
Set \`JWT_SECRET\` in \`.env\` before starting — the server refuses to boot without a
random value of at least 32 characters. Generate one with:

\`\`\`bash
${GO_SECRET_OPENSSL}
\`\`\`

or, on Windows PowerShell 5.1+:

\`\`\`powershell
${GO_SECRET_POWERSHELL}
\`\`\`
`
  : ''}
## Commands

- \`go run ./cmd/server\` — run the server
- \`go build ./cmd/server\` — build the binary
- \`go vet ./...\` — static checks
${hasTesting ? '- `go test ./...` — API and unit tests\n' : ''}
## Docker

Compose reads \`.env\`, so create it first (skip if you already did):

\`\`\`bash
cp .env.example .env
docker compose up --build
\`\`\`${hasAuth ? '\n\nSet `JWT_SECRET` in `.env` before the first run (see above).' : ''}

## Database limitation

The JSON file store (\`internal/store/\`, used through \`internal/jsonrepo/\`) is
**single-process only** — it serializes writes with an in-process mutex and an atomic
rename, which protects against corruption from concurrent requests within one process,
but not against multiple replicas writing the same file. Run exactly one replica. Swapping
in a real database later (e.g. MySQL) means implementing the same \`note.Repository\`
interface against it and changing the construction in \`cmd/server/main.go\` — no handler
or middleware code needs to change.
`;
};

// Root builder file (composed by src/scaffold/backend/index.ts), not part of
// getBackendFileMap — Fullstack's own root README (Phase 07) replaces this one.
export const backendReadmeTemplate = (cart: BackendCore): string =>
  cart.language === 'GO_FIBER' ? goReadmeTemplate(cart) : nodeReadmeTemplate(cart);
