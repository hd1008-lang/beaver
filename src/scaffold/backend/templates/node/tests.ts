// Centralized test pattern (mirrors src/scaffold/react-vite/templates/testing-setup.ts):
// all test code lives under top-level test/, never inside src/. Paired *.spec.md
// contracts under test/specs/ document what each test file covers.
//
// Generated test bodies deliberately use string concatenation (`+`) instead of
// nested template literals — nesting a backtick template literal inside this
// file's own backtick-delimited template string requires escaping both the
// backtick and every `${`, which is error-prone to hand-write and easy to get
// wrong silently. Concatenation sidesteps it.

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

// The root tsconfig pins rootDir to src/, which makes `tsc -p test` fail with
// TS6059 (test files live outside it). Override rootDir to the project root and
// type-check only (noEmit) — the build itself keeps compiling src/ alone.
export const testTsconfigTemplate = (): string =>
  JSON.stringify(
    {
      extends: '../tsconfig.json',
      compilerOptions: {
        rootDir: '..',
        noEmit: true,
      },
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

export const notesTestTemplate = (hasAuth: boolean): string => {
  const headersLine = hasAuth ? '    const headers = await authHeader(app);\n' : '';
  const set = hasAuth ? '\n      .set(headers)' : '';

  return `import { describe, it, expect } from 'vitest';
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
${headersLine}
    const created = await request(app)
      .post('/api/notes')${set}
      .send({ title: 'hello' });
    expect(created.status).toBe(201);
    expect(created.body.title).toBe('hello');

    const list = await request(app)
      .get('/api/notes')${set};
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(1);
  });

  it('returns 404 with the error envelope for an unknown id', async () => {
    const app = buildApp();
${headersLine}
    const res = await request(app)
      .get('/api/notes/does-not-exist')${set};
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('rejects a missing, blank or non-string title and a non-string body with 400', async () => {
    const app = buildApp();
${headersLine}
    const payloads = [{}, { title: '' }, { title: '   ' }, { title: { a: 1 } }, { title: 'ok', body: 5 }];
    for (const payload of payloads) {
      const res = await request(app)
        .post('/api/notes')${set}
        .send(payload);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('BAD_REQUEST');
    }
  });

  it('updates only title and body, never id or createdAt', async () => {
    const app = buildApp();
${headersLine}
    const created = await request(app)
      .post('/api/notes')${set}
      .send({ title: 'before' });

    const res = await request(app)
      .put('/api/notes/' + created.body.id)${set}
      .send({ id: 'hijacked', createdAt: '1970-01-01T00:00:00.000Z', extra: true, title: 'after' });
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(created.body.id);
    expect(res.body.createdAt).toBe(created.body.createdAt);
    expect(res.body.title).toBe('after');
    expect(res.body).not.toHaveProperty('extra');
  });

  it('rejects an update with no known field with 400', async () => {
    const app = buildApp();
${headersLine}
    const created = await request(app)
      .post('/api/notes')${set}
      .send({ title: 'keep' });

    for (const payload of [{}, { id: 'x' }]) {
      const res = await request(app)
        .put('/api/notes/' + created.body.id)${set}
        .send(payload);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('BAD_REQUEST');
    }
  });

  it('deletes a note once, then returns 404', async () => {
    const app = buildApp();
${headersLine}
    const created = await request(app)
      .post('/api/notes')${set}
      .send({ title: 'bye' });

    const first = await request(app)
      .delete('/api/notes/' + created.body.id)${set};
    expect(first.status).toBe(204);

    const second = await request(app)
      .delete('/api/notes/' + created.body.id)${set};
    expect(second.status).toBe(404);
    expect(second.body.error.code).toBe('NOT_FOUND');
  });

  it('answers client errors with 4xx in the error envelope, not 500', async () => {
    const app = buildApp();
${headersLine}
    const malformed = await request(app)
      .post('/api/notes')${set}
      .set('Content-Type', 'application/json')
      .send('{"title":');
    expect(malformed.status).toBe(400);
    expect(malformed.body.error.code).toBe('BAD_REQUEST');

    const tooLarge = await request(app)
      .post('/api/notes')${set}
      .send({ title: 'x'.repeat(200 * 1024) });
    expect(tooLarge.status).toBe(413);
    expect(tooLarge.body.error.code).toBe('PAYLOAD_TOO_LARGE');

    const badEncoding = await request(app)
      .get('/api/notes/%E0%A4%A')${set};
    expect(badEncoding.status).toBe(400);
    expect(badEncoding.body.error.code).toBe('BAD_REQUEST');
  });
});
`;
};

// Only emitted when auth is JWT and testing is STANDARD.
export const authTestTemplate = (): string => `import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { Express } from 'express';
import path from 'node:path';
import os from 'node:os';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { createApp } from '../../src/app';
import { JsonStore } from '../../src/repositories/json/json-store';
import { JsonNoteRepository } from '../../src/repositories/json/json-note-repository';
import { JsonUserRepository } from '../../src/repositories/json/json-user-repository';

const buildApp = (): { app: Express; usersPath: string } => {
  const usersPath = path.join(os.tmpdir(), 'auth-users-' + randomUUID() + '.json');
  const app = createApp({
    notes: new JsonNoteRepository(
      new JsonStore(path.join(os.tmpdir(), 'auth-notes-' + randomUUID() + '.json'), { notes: [] })
    ),
    users: new JsonUserRepository(new JsonStore(usersPath, { users: [] })),
    jwtSecret: 'test-secret',
    corsOrigin: 'http://localhost:5173',
  });
  return { app, usersPath };
};

const credentials = { email: 'user@example.com', password: 'password123' };

// Paired contract: test/specs/api/notes.spec.md
describe('/api/auth', () => {
  it('registers a user and returns a token', async () => {
    const { app } = buildApp();
    const res = await request(app).post('/api/auth/register').send(credentials);
    expect(res.status).toBe(201);
    expect(typeof res.body.token).toBe('string');
  });

  it('rejects a duplicate email, ignoring case and surrounding spaces, with 409', async () => {
    const { app } = buildApp();
    await request(app).post('/api/auth/register').send(credentials);
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: '  USER@Example.com ', password: 'another-password' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('creates exactly one user when the same email registers concurrently', async () => {
    const { app, usersPath } = buildApp();
    const results = await Promise.all(
      Array.from({ length: 5 }, () => request(app).post('/api/auth/register').send(credentials))
    );
    const statuses = results.map((res) => res.status).sort();
    expect(statuses).toEqual([201, 409, 409, 409, 409]);

    const stored = JSON.parse(await readFile(usersPath, 'utf-8')) as { users: unknown[] };
    expect(stored.users).toHaveLength(1);
  });

  it('logs in with the right password and normalizes the email', async () => {
    const { app } = buildApp();
    await request(app).post('/api/auth/register').send(credentials);

    const ok = await request(app)
      .post('/api/auth/login')
      .send({ email: ' User@Example.COM', password: credentials.password });
    expect(ok.status).toBe(200);
    expect(typeof ok.body.token).toBe('string');

    const wrong = await request(app)
      .post('/api/auth/login')
      .send({ email: credentials.email, password: 'wrong-password' });
    expect(wrong.status).toBe(401);
    expect(wrong.body.error.code).toBe('UNAUTHORIZED');

    const unknown = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: credentials.password });
    expect(unknown.status).toBe(401);
  });

  it('rejects missing or non-string credentials with 400 on both routes', async () => {
    const { app } = buildApp();
    const payloads = [
      {},
      { email: 'user@example.com' },
      { email: 'user@example.com', password: '' },
      { email: 'user@example.com', password: 12345678 },
      { email: 5, password: 'password123' },
    ];
    for (const route of ['/api/auth/register', '/api/auth/login']) {
      for (const payload of payloads) {
        const res = await request(app).post(route).send(payload);
        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('BAD_REQUEST');
      }
    }
  });

  it('protects /api/notes: no token and a bad token get 401, a real token gets 200', async () => {
    const { app } = buildApp();

    const none = await request(app).get('/api/notes');
    expect(none.status).toBe(401);
    expect(none.body.error.code).toBe('UNAUTHORIZED');

    const bad = await request(app).get('/api/notes').set('Authorization', 'Bearer not-a-token');
    expect(bad.status).toBe(401);

    const registered = await request(app).post('/api/auth/register').send(credentials);
    const ok = await request(app)
      .get('/api/notes')
      .set('Authorization', 'Bearer ' + registered.body.token);
    expect(ok.status).toBe(200);
  });
});
`;

export const notesSpecMdTemplate = (hasAuth: boolean, hasKit: boolean): string =>
  `# health.test.ts / notes.test.ts${hasAuth ? ' / auth.test.ts' : ''} — Contract

${hasKit ? 'Traces to: \`.beaver/docs/features/notes/notes.spec.en.md\`\n\n' : ''}| Case | Covers |
|---|---|
| GET /health returns ok | Health route responds 200 with a status payload |
| create and list a note | POST /api/notes then GET /api/notes round-trips through the JSON store |
| 404 error envelope | GET /api/notes/:id with an unknown id returns \`{ error: { code, message } }\` |
| invalid POST body | Missing, blank or non-string \`title\` and non-string \`body\` return 400 \`BAD_REQUEST\` |
| update picks title/body only | PUT never changes \`id\` or \`createdAt\` and drops unknown keys |
| update with no known field | PUT with neither \`title\` nor \`body\` returns 400 |
| delete twice | DELETE returns 204 once, then 404 for the same id |
| client errors are 4xx | Malformed JSON 400, body over 100kb 413, bad percent-encoding in the id 400 — all in the error envelope |
${hasAuth
  ? `| register returns a token | POST /api/auth/register responds 201 with \`{ token }\` |
| duplicate email | Same email (any case, surrounding spaces) returns 409 \`CONFLICT\` |
| concurrent register | Five simultaneous registrations of one email give one 201, four 409, one stored user |
| login | Right password 200 (email normalized), wrong password or unknown email 401 |
| invalid credentials | Missing or non-string email/password return 400 on register and login |
| notes need a token | /api/notes returns 401 without or with a bad token, 200 with a real one |
`
  : ''}
Add a row here for every new test case in \`test/api/*.test.ts\`.
`;
