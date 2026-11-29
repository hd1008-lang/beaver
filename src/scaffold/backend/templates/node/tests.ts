// Centralized test pattern (mirrors src/scaffold/react-vite/templates/testing-setup.ts):
// all test code lives under top-level test/, never inside src/. Paired *.spec.md
// contracts under test/specs/ document what each test file covers.
//
// Generated test bodies deliberately use string concatenation (`+`) instead of
// nested template literals — nesting a backtick template literal inside this
// file's own backtick-delimited template string requires escaping both the
// backtick and every `${`, which is error-prone to hand-write and easy to get
// wrong silently (see .agents/memory/dev/MEMORY.md). Concatenation sidesteps it.

export const testReadmeTemplate = (): string =>
  `# test/ — Centralized API Tests

All test code lives here — never inside \`src/\`.

## Layout

\`\`\`
test/
├── api/                # supertest-driven HTTP tests, one file per route group
├── specs/api/           # paired *.spec.md contracts — documentation, NEVER executed
└── tsconfig.json        # extends root tsconfig for editor support
\`\`\`

## Conventions

- Every test file has a paired contract at \`test/specs/<same-path>/<name>.spec.md\` listing what each case covers.
- Tests drive \`createApp()\` directly via supertest — no port is bound, no real network I/O.
- Each test builds its own \`JsonStore\` against a temp-dir db file so tests never share or mutate the project's real \`data/db.json\`.

## Running

- \`npm test\` — watch mode
- \`npm run test:run\` — single run (CI)
`;

export const testTsconfigTemplate = (): string =>
  JSON.stringify(
    {
      extends: '../tsconfig.json',
      include: ['.'],
    },
    null,
    2
  );

export const healthTestTemplate = (hasAuth: boolean): string => `import { describe, it, expect } from 'vitest';
import request from 'supertest';
import path from 'node:path';
import os from 'node:os';
import { randomUUID } from 'node:crypto';
import { createApp } from '../../src/app';
import { JsonStore } from '../../src/repositories/json/json-store';
import { JsonNoteRepository } from '../../src/repositories/json/json-note-repository';
${hasAuth ? "import { JsonUserRepository } from '../../src/repositories/json/json-user-repository';\n" : ''}
// Paired contract: test/specs/api/notes.spec.md
describe('GET /health', () => {
  it('returns an ok status', async () => {
    const dbPath = path.join(os.tmpdir(), 'health-test-' + randomUUID() + '.json');
    const notes = new JsonNoteRepository(new JsonStore(dbPath, { notes: [] }));
    const app = createApp({
      notes,
${hasAuth
  ? `      users: new JsonUserRepository(
        new JsonStore(path.join(os.tmpdir(), 'health-users-' + randomUUID() + '.json'), { users: [] })
      ),
      jwtSecret: 'test-secret',
`
  : ''}      corsOrigin: 'http://localhost:5173',
    });

    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });
});
`;

export const notesTestTemplate = (hasAuth: boolean): string => `import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { Express } from 'express';
import path from 'node:path';
import os from 'node:os';
import { randomUUID } from 'node:crypto';
import { createApp } from '../../src/app';
import { JsonStore } from '../../src/repositories/json/json-store';
import { JsonNoteRepository } from '../../src/repositories/json/json-note-repository';
${hasAuth ? "import { JsonUserRepository } from '../../src/repositories/json/json-user-repository';\n" : ''}
const buildApp = (): Express => {
  const dbPath = path.join(os.tmpdir(), 'notes-test-' + randomUUID() + '.json');
  const notes = new JsonNoteRepository(new JsonStore(dbPath, { notes: [] }));
  return createApp({
    notes,
${hasAuth
  ? `    users: new JsonUserRepository(
      new JsonStore(path.join(os.tmpdir(), 'notes-users-' + randomUUID() + '.json'), { users: [] })
    ),
    jwtSecret: 'test-secret',
`
  : ''}    corsOrigin: 'http://localhost:5173',
  });
};
${hasAuth
  ? `
// Registers a fresh user and returns a ready-to-use Authorization header.
const authHeader = async (app: Express): Promise<{ Authorization: string }> => {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ email: 'user-' + randomUUID() + '@example.com', password: 'password123' });
  return { Authorization: 'Bearer ' + res.body.token };
};
`
  : ''}
// Paired contract: test/specs/api/notes.spec.md
describe('/api/notes', () => {
  it('creates and lists a note', async () => {
    const app = buildApp();
${hasAuth ? '    const headers = await authHeader(app);\n' : ''}
    const created = await request(app)
      .post('/api/notes')
${hasAuth ? '      .set(headers)\n' : ''}      .send({ title: 'hello' });
    expect(created.status).toBe(201);
    expect(created.body.title).toBe('hello');

    const list = await request(app)
      .get('/api/notes')${hasAuth ? '\n      .set(headers)' : ''};
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(1);
  });

  it('returns 404 with the error envelope for an unknown id', async () => {
    const app = buildApp();
${hasAuth ? '    const headers = await authHeader(app);\n' : ''}
    const res = await request(app)
      .get('/api/notes/does-not-exist')${hasAuth ? '\n      .set(headers)' : ''};
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
`;

export const notesSpecMdTemplate = (): string =>
  `# health.test.ts / notes.test.ts — Contract

Traces to: \`docs/features/notes/notes.spec.en.md\`

| Case | Covers |
|---|---|
| GET /health returns ok | Health route responds 200 with a status payload |
| create and list a note | POST /api/notes then GET /api/notes round-trips through the JSON store |
| 404 error envelope | GET /api/notes/:id with an unknown id returns \`{ error: { code, message } }\` |

Add a row here for every new test case in \`test/api/*.test.ts\`.
`;
