// loadConfig -> build repositories -> createApp -> listen -> graceful shutdown.
// The only place in the generated project that constructs a JsonStore/JsonNoteRepository —
// swapping in MySQL later means changing this file, not any route/middleware.
export const indexTsTemplate = (hasAuth: boolean): string => `import path from 'node:path';
import { createApp } from './app';
import { loadConfig } from './config';
import { JsonStore } from './repositories/json/json-store';
import { JsonNoteRepository } from './repositories/json/json-note-repository';
${hasAuth ? "import { JsonUserRepository } from './repositories/json/json-user-repository';\n" : ''}
const config = loadConfig();

const notes = new JsonNoteRepository(new JsonStore(config.dbPath, { notes: [] }));
${hasAuth
  ? `// Users live in a sibling file next to db.json — a separate JsonStore instance
// keeps the notes and users schemas independent (no shared-shape coupling).
const usersDbPath = path.join(path.dirname(config.dbPath), 'users.json');
const users = new JsonUserRepository(new JsonStore(usersDbPath, { users: [] }));
`
  : ''}
const app = createApp({
  notes,
${hasAuth ? '  users,\n  jwtSecret: config.jwtSecret,\n' : ''}  corsOrigin: config.corsOrigin,
  staticDir: config.staticDir,
});

const server = app.listen(config.port, () => {
  console.log(\`Server listening on port \${config.port}\`);
});

const shutdown = (signal: string) => {
  console.log(\`Received \${signal}, shutting down gracefully...\`);
  server.close(() => process.exit(0));
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
`;
