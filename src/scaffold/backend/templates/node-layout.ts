import { BackendCore } from '@src/types';
import { FileMap } from '@src/scaffold/utils';
import { backendPackageJsonTemplate } from './node/package-json';
import { backendTsconfigTemplate } from './node/tsconfig';
import { indexTsTemplate } from './node/index';
import { appTsTemplate } from './node/app';
import { configTsTemplate } from './node/config';
import { errorsTsTemplate } from './node/errors';
import { typesTsTemplate } from './node/types';
import { validationTsTemplate } from './node/validation';
import { requestLoggerTsTemplate, notFoundTsTemplate, errorHandlerTsTemplate } from './node/middleware';
import { healthRouteTsTemplate, notesRouteTsTemplate } from './node/routes';
import { noteRepositoryTsTemplate } from './node/repositories';
import { jsonStoreTsTemplate } from './node/json-store';
import { jsonNoteRepositoryTsTemplate } from './node/json-note-repository';
import {
  jwtTsTemplate,
  requireAuthTsTemplate,
  userRepositoryTsTemplate,
  jsonUserRepositoryTsTemplate,
  authRouteTsTemplate,
} from './node/auth';
import { backendVitestConfigTemplate } from './node/vitest-config';
import {
  testReadmeTemplate,
  testTsconfigTemplate,
  healthTestTemplate,
  notesTestTemplate,
  authTestTemplate,
  notesSpecMdTemplate,
} from './node/tests';
import { envExampleTemplate } from './env-example';
import { backendGitignoreTemplate } from './gitignore';

// Node + Express half of getBackendFileMap (src/scaffold/backend/templates/backend-map.ts).
// Reused verbatim by the standalone Backend API project type and, from Phase 07, by
// Fullstack via prefix('server', ...) — this map never knows which caller it's under.
export const getNodeFileMap = (cart: BackendCore): FileMap => {
  const hasAuth = cart.auth === 'JWT';
  const hasTesting = cart.testing === 'STANDARD';

  const files: FileMap = [
    { relativePath: 'package.json', content: backendPackageJsonTemplate(cart) },
    { relativePath: 'tsconfig.json', content: backendTsconfigTemplate() },
    { relativePath: '.env.example', content: envExampleTemplate(hasAuth, cart.language) },
    { relativePath: '.gitignore', content: backendGitignoreTemplate(hasAuth, cart.language) },

    { relativePath: 'src/index.ts', content: indexTsTemplate(hasAuth) },
    { relativePath: 'src/app.ts', content: appTsTemplate(hasAuth) },
    { relativePath: 'src/config.ts', content: configTsTemplate(hasAuth) },
    { relativePath: 'src/errors.ts', content: errorsTsTemplate() },
    { relativePath: 'src/types.ts', content: typesTsTemplate() },
    { relativePath: 'src/validation.ts', content: validationTsTemplate() },

    { relativePath: 'src/middleware/request-logger.ts', content: requestLoggerTsTemplate() },
    { relativePath: 'src/middleware/error-handler.ts', content: errorHandlerTsTemplate() },
    { relativePath: 'src/middleware/not-found.ts', content: notFoundTsTemplate() },

    { relativePath: 'src/routes/health.ts', content: healthRouteTsTemplate() },
    { relativePath: 'src/routes/notes.ts', content: notesRouteTsTemplate(hasAuth) },

    { relativePath: 'src/repositories/note-repository.ts', content: noteRepositoryTsTemplate() },
    { relativePath: 'src/repositories/json/json-store.ts', content: jsonStoreTsTemplate() },
    {
      relativePath: 'src/repositories/json/json-note-repository.ts',
      content: jsonNoteRepositoryTsTemplate(),
    },
  ];

  if (hasAuth) {
    files.push(
      { relativePath: 'src/auth/jwt.ts', content: jwtTsTemplate() },
      { relativePath: 'src/middleware/require-auth.ts', content: requireAuthTsTemplate() },
      { relativePath: 'src/routes/auth.ts', content: authRouteTsTemplate() },
      { relativePath: 'src/repositories/user-repository.ts', content: userRepositoryTsTemplate() },
      {
        relativePath: 'src/repositories/json/json-user-repository.ts',
        content: jsonUserRepositoryTsTemplate(),
      }
    );
  }

  if (hasTesting) {
    files.push(
      { relativePath: 'vitest.config.ts', content: backendVitestConfigTemplate() },
      { relativePath: 'test/README.md', content: testReadmeTemplate() },
      { relativePath: 'test/tsconfig.json', content: testTsconfigTemplate() },
      { relativePath: 'test/api/health.test.ts', content: healthTestTemplate(hasAuth) },
      { relativePath: 'test/api/notes.test.ts', content: notesTestTemplate(hasAuth) },
      { relativePath: 'test/specs/api/notes.spec.md', content: notesSpecMdTemplate(hasAuth, cart.ai !== 'NOT_USING') }
    );
    if (hasAuth) {
      files.push({ relativePath: 'test/api/auth.test.ts', content: authTestTemplate() });
    }
  }

  return files;
};
