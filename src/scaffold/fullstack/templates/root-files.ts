import { FullstackCore } from '@src/types';
import { FileMap } from '@src/scaffold/utils';
import { GO_SECRET_OPENSSL, GO_SECRET_POWERSHELL } from '@src/scaffold/backend/templates/secret-instructions';
import { npmBaseName } from './carts';

// Port the server listens on when run directly (matches server/.env.example and the
// container port in docker-compose.yml: Go/Fiber 8080, Node/Express 3000).
export const serverPort = (language: FullstackCore['language']): number =>
  language === 'GO_FIBER' ? 8080 : 3000;

// Order matters: `.env.*` style patterns come before `!.env.example` so the example
// files (root and server/) stay tracked while every real env file is ignored.
// data/db.json itself stays tracked (the Docker build seeds the volume from it); only
// the secret users file and the JSON store's temp files are ignored. The server/ and
// web/ trees carry their own .gitignore for their build output.
const rootGitignoreTemplate = (): string =>
  `# Dependencies
node_modules/

# Build output
dist/

# Environment variables
.env
.env.local
.env.*.local
.env.production
.env.staging
!.env.example

# Local data (users file with password hashes, JSON store temp files)
data/users.json
data/*.tmp

# Editor directories and files
.vscode/*
!.vscode/extensions.json
.idea
.DS_Store

# Logs
*.log

# Guard-script audit log (local-only noise, not team-shared)
.agents/audit.log
`;

// Variables read by docker-compose.yml itself (host port + chown ids). The server's own
// settings live in server/.env, which compose loads through env_file.
const rootEnvExampleTemplate = (): string =>
  `# Host port the app is published on (container port is fixed by the image)
APP_PORT=8282
# Owner of the ./data volume contents — set to \`id -u\` / \`id -g\` on Linux
HOST_UID=1000
HOST_GID=1000
`;

const rootPackageJsonTemplate = (cart: FullstackCore): string => {
  const scripts: Record<string, string> = {
    'dev:web': 'npm run dev -w web',
    'dev:server': 'npm run dev -w server',
    build: 'npm run build -w web && npm run build -w server',
  };

  if (cart.testing === 'STANDARD') {
    scripts['test'] = 'npm run test:run -w web && npm run test:run -w server';
  }

  return JSON.stringify(
    {
      name: npmBaseName(cart.projectName),
      private: true,
      version: '0.0.0',
      workspaces: ['web', 'server'],
      scripts,
    },
    null,
    2
  );
};

const rootReadmeTemplate = (cart: FullstackCore): string => {
  const isGo = cart.language === 'GO_FIBER';
  const hasAuth = cart.auth === 'JWT';
  const hasTesting = cart.testing === 'STANDARD';
  const port = serverPort(cart.language);

  const secretBlock = !hasAuth
    ? ''
    : isGo
      ? `
Set \`JWT_SECRET\` in \`server/.env\` before the first run — the server refuses to boot
without a random value of at least 32 characters. Generate one with:

\`\`\`bash
${GO_SECRET_OPENSSL}
\`\`\`

or, on Windows PowerShell 5.1+:

\`\`\`powershell
${GO_SECRET_POWERSHELL}
\`\`\`
`
      : `
Set \`JWT_SECRET\` in \`server/.env\` before the first run — the server refuses to boot
without a random value of at least 32 characters (\`server/.env.example\` shows a command
that generates one).
`;

  const devSection = isGo
    ? `## Local development

The frontend is a standalone npm project in \`web/\`; the server is a Go module in
\`server/\` (Go 1.26 or newer).

\`\`\`bash
cp server/.env.example server/.env
cd server && go run ./cmd/server     # http://localhost:${port}
\`\`\`

\`\`\`bash
cd web && npm install && npm run dev  # http://localhost:5173
\`\`\`
`
    : `## Local development

\`web/\` and \`server/\` are npm workspaces of this repo, so one install at the root covers both.

\`\`\`bash
cp server/.env.example server/.env
npm install
npm run dev:server     # http://localhost:${port}
npm run dev:web        # http://localhost:5173
\`\`\`
`;

  const testSection = !hasTesting
    ? ''
    : isGo
      ? `
## Tests

\`\`\`bash
cd server && go test ./...
cd web && npm run test:run
\`\`\`
`
      : `
## Tests

\`\`\`bash
npm test
\`\`\`
`;

  return `# ${cart.projectName}

${cart.productDescription || 'A fullstack project (React + Vite frontend, ' + (isGo ? 'Go + Fiber' : 'Node + Express') + ' backend), scaffolded by beaver.'}

## Layout

- \`web/\` — React + Vite frontend
- \`server/\` — ${isGo ? 'Go + Fiber' : 'Node + Express + TypeScript'} backend API
- \`data/db.json\` — the JSON file store, mounted into the container as a volume
- \`Dockerfile\`, \`docker-compose.yml\` — one image: the server also serves the built frontend

${devSection}
In development the two halves run on different origins. The server allows the frontend's
origin through \`CORS_ORIGIN\` (default \`http://localhost:5173\`), and the frontend reaches the
API through \`VITE_API_URL\` — for example \`VITE_API_URL=http://localhost:${port}\` in
\`web/.env.local\`. There is no Vite dev proxy.
${testSection}
## Docker

Compose needs both env files, so create them first (skip any you already have):

\`\`\`bash
cp .env.example .env
cp server/.env.example server/.env
\`\`\`
${secretBlock}
Then build and start:

\`\`\`bash
docker compose up --build
\`\`\`

The app is published on \`APP_PORT\` (default 8282): \`http://localhost:8282\` serves the
frontend, \`/health\` and \`/api/*\` the server. The container listens on port ${port}.

\`data/\` is mounted into the container, so notes survive \`docker compose down\`.

## Database limitation

The JSON file store is **single-process only** — it serializes writes inside one process,
which protects against corruption from concurrent requests, but not against multiple
replicas writing the same file. Run exactly one replica. Swapping in a real database later
(e.g. MySQL) means implementing the same repository interface in \`server/\`.
`;
};

// Lockfile-location coupling (plan backend-fullstack, risk R2): the Go variant has NO
// root package.json and no npm workspaces — web/ is a standalone npm project whose
// lockfile lives at web/package-lock.json, and its Dockerfile does
// `COPY web/package.json web/package-lock.json*`. The Node variant is the opposite: the
// workspaces root owns the single package-lock.json. Adding workspaces to the Go variant
// (or dropping them from Node) silently breaks the Docker layer cache / install step.
export const getRootFileMap = (cart: FullstackCore): FileMap => [
  { relativePath: '.gitignore', content: rootGitignoreTemplate() },
  { relativePath: '.env.example', content: rootEnvExampleTemplate() },
  { relativePath: 'data/db.json', content: JSON.stringify({ notes: [] }, null, 2) },
  { relativePath: 'README.md', content: rootReadmeTemplate(cart) },
  ...(cart.language === 'NODE_EXPRESS'
    ? [{ relativePath: 'package.json', content: rootPackageJsonTemplate(cart) }]
    : []),
];
