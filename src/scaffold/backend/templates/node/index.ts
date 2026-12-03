// loadConfig -> build repositories -> createApp -> listen -> graceful shutdown.
// The only place in the generated project that constructs a JsonStore/JsonNoteRepository —
// swapping in MySQL later means changing this file, not any route/middleware.
export const indexTsTemplate = (hasAuth: boolean): string => `import path from 'node:path';
import { createApp } from './app';
import { Config, loadConfig } from './config';
import { JsonStore } from './repositories/json/json-store';
import { JsonNoteRepository } from './repositories/json/json-note-repository';
${hasAuth ? "import { JsonUserRepository } from './repositories/json/json-user-repository';\n" : ''}
// A bad or missing env var is a startup error: print one clear line and exit 1.
const loadConfigOrExit = (): Config => {
  try {
    return loadConfig();
  } catch (err) {
    console.error(\`Configuration error: \${err instanceof Error ? err.message : String(err)}\`);
    process.exit(1);
  }
};

const config = loadConfigOrExit();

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

// Express 5 hands listen errors (e.g. EADDRINUSE) to this callback instead of
// throwing, so a failed bind must be checked here — never log "listening" blindly.
const server = app.listen(config.port, (err?: Error) => {
  if (err) {
    console.error(\`Failed to start server on port \${config.port}: \${err.message}\`);
    process.exit(1);
  }
  console.log(\`Server listening on port \${config.port}\`);
});

const shutdown = (signal: string) => {
  console.log(\`Received \${signal}, shutting down gracefully...\`);
  server.close(() => process.exit(0));
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
`;
