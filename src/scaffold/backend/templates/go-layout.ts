import { BackendCore } from '@src/types';
import { FileMap } from '@src/scaffold/utils';
import { envExampleTemplate } from './env-example';
import { backendGitignoreTemplate } from './gitignore';
import { goModulePath } from './go/module-path';
import { goModTemplate } from './go/go-mod';
import { goSumTemplate } from './go/go-sum';
import { mainGoTemplate } from './go/main';
import { configGoTemplate } from './go/config';
import { serverGoTemplate } from './go/server';
import { serverMiddlewareGoTemplate } from './go/server-middleware';
import { httperrGoTemplate } from './go/httperr';
import { noteGoTemplate, noteRepositoryGoTemplate } from './go/note-model';
import { noteInputGoTemplate } from './go/note-input';
import { noteHandlerGoTemplate } from './go/note-handler';
import { jsonstoreGoTemplate } from './go/jsonstore';
import { jsonrepoNoteGoTemplate } from './go/jsonrepo';
import { jsonrepoUserGoTemplate } from './go/jsonrepo-user';
import { userGoTemplate } from './go/user';
import { authTokenGoTemplate } from './go/auth-token';
import { authPasswordGoTemplate } from './go/auth-password';
import { authMiddlewareGoTemplate } from './go/auth-middleware';
import { authHandlerGoTemplate } from './go/auth-handler';
import { configTestGoTemplate } from './go/test-config';
import { serverTestGoTemplate } from './go/test-server';
import { noteInputTestGoTemplate } from './go/test-input';
import { jsonstoreTestGoTemplate } from './go/test-store';
import { authTestGoTemplate } from './go/test-auth';
import { serverAuthTestGoTemplate } from './go/test-server-auth';

// Go + Fiber v3 half of getBackendFileMap (backend-map.ts). Pure: every file is a string
// function of the cart. The module path comes from one helper so go.mod and every import
// agree. Testing (cart.testing === 'STANDARD') adds colocated *_test.go files; with JWT
// also the auth tests. Nothing test-related is emitted otherwise.
export const getGoFileMap = (cart: BackendCore): FileMap => {
  const hasAuth = cart.auth === 'JWT';
  const hasTesting = cart.testing === 'STANDARD';

  const mod = goModulePath(cart.projectName);

  const files: FileMap = [
    { relativePath: 'go.mod', content: goModTemplate(mod) },
    { relativePath: 'go.sum', content: goSumTemplate() },
    { relativePath: '.env.example', content: envExampleTemplate(hasAuth, cart.language) },
    { relativePath: '.gitignore', content: backendGitignoreTemplate(hasAuth, cart.language) },

    { relativePath: 'cmd/server/main.go', content: mainGoTemplate(mod, hasAuth) },

    { relativePath: 'internal/config/config.go', content: configGoTemplate(hasAuth) },

    { relativePath: 'internal/server/server.go', content: serverGoTemplate(mod, hasAuth) },
    { relativePath: 'internal/server/middleware.go', content: serverMiddlewareGoTemplate(mod) },

    { relativePath: 'internal/httperr/httperr.go', content: httperrGoTemplate() },

    { relativePath: 'internal/note/note.go', content: noteGoTemplate() },
    { relativePath: 'internal/note/repository.go', content: noteRepositoryGoTemplate() },
    { relativePath: 'internal/note/input.go', content: noteInputGoTemplate(mod) },
    { relativePath: 'internal/note/handler.go', content: noteHandlerGoTemplate(mod) },

    { relativePath: 'internal/store/jsonstore.go', content: jsonstoreGoTemplate() },
    { relativePath: 'internal/jsonrepo/note.go', content: jsonrepoNoteGoTemplate(mod) },
  ];

  if (hasAuth) {
    files.push(
      { relativePath: 'internal/auth/token.go', content: authTokenGoTemplate() },
      { relativePath: 'internal/auth/password.go', content: authPasswordGoTemplate() },
      { relativePath: 'internal/auth/middleware.go', content: authMiddlewareGoTemplate(mod) },
      { relativePath: 'internal/auth/handler.go', content: authHandlerGoTemplate(mod) },
      { relativePath: 'internal/user/user.go', content: userGoTemplate() },
      { relativePath: 'internal/jsonrepo/user.go', content: jsonrepoUserGoTemplate(mod) }
    );
  }

  if (hasTesting) {
    files.push(
      { relativePath: 'internal/config/config_test.go', content: configTestGoTemplate(hasAuth) },
      { relativePath: 'internal/server/server_test.go', content: serverTestGoTemplate(mod, hasAuth) },
      { relativePath: 'internal/note/input_test.go', content: noteInputTestGoTemplate(mod) },
      { relativePath: 'internal/store/jsonstore_test.go', content: jsonstoreTestGoTemplate() }
    );
    if (hasAuth) {
      files.push(
        { relativePath: 'internal/auth/auth_test.go', content: authTestGoTemplate() },
        { relativePath: 'internal/server/auth_test.go', content: serverAuthTestGoTemplate(mod) }
      );
    }
  }

  return files;
};
