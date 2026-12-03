// createApp is exported (not just invoked in index.ts) specifically so
// supertest can drive it in tests without binding a real port.
export const appTsTemplate = (hasAuth: boolean): string => `import express, { Express } from 'express';
import cors from 'cors';
import path from 'node:path';
import { NoteRepository } from './repositories/note-repository';
${hasAuth ? "import { UserRepository } from './repositories/user-repository';\n" : ''}import { requestLogger } from './middleware/request-logger';
import { errorHandler } from './middleware/error-handler';
import { notFound } from './middleware/not-found';
import { createHealthRouter } from './routes/health';
import { createNotesRouter } from './routes/notes';
${hasAuth ? "import { createAuthRouter } from './routes/auth';\n" : ''}
export interface AppDeps {
  notes: NoteRepository;
${hasAuth ? '  users: UserRepository;\n  jwtSecret: string;\n' : ''}  corsOrigin: string;
  // Set only when this app map is embedded in a Fullstack build (server serves
  // the FE's static dist/) — absent for the standalone Backend API project type.
  staticDir?: string;
}

export const createApp = (deps: AppDeps): Express => {
  const app = express();

  app.use(cors({ origin: deps.corsOrigin }));
  app.use(express.json({ limit: '100kb' }));
  app.use(requestLogger);

  app.use('/health', createHealthRouter());
${hasAuth ? "  app.use('/api/auth', createAuthRouter(deps.users, deps.jwtSecret));\n" : ''}  app.use('/api/notes', createNotesRouter(deps.notes${hasAuth ? ', deps.jwtSecret' : ''}));

  if (deps.staticDir) {
    // Resolved so a relative STATIC_DIR works (res.sendFile needs an absolute path).
    const staticDir = path.resolve(deps.staticDir);
    app.use(express.static(staticDir));
    // Pathless SPA fallback. Express 5's path-to-regexp v8 rejects a bare '*'
    // route string (app.get('*', ...) throws at startup) — a path-less
    // app.use() middleware matches every request under both Express 4 and 5.
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.originalUrl.startsWith('/api') || req.originalUrl.startsWith('/health')) {
        next();
        return;
      }
      res.sendFile(path.join(staticDir, 'index.html'));
    });
  }

  app.use(notFound);
  app.use(errorHandler);

  return app;
};
`;
