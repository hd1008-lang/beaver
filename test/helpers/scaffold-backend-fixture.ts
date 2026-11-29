import path from 'path';
import { scaffoldBackend } from '@src/scaffold/backend';
import {
  Cart,
  BACKEND_MENU_LANGUAGE_VALUE,
  BACKEND_MENU_AUTH_VALUE,
  BACKEND_MENU_TESTING_VALUE,
  BACKEND_MENU_AI_VALUE,
} from '@src/types';
import { MENU_OPTIONS_LEVEL_1 } from '@src/constants';

// Non-interactive scaffold entry point for CI/manual verification. Cloned from
// test/helpers/scaffold-fixture.ts:16-38 — chdir into the target's parent and
// scaffold the basename, mirroring how the interactive CLI is actually invoked
// (scaffoldBackend resolves cart.projectName relative to process.cwd()).
// Usage: npx tsx test/helpers/scaffold-backend-fixture.ts <absolute-target-path> <NODE_EXPRESS|GO_FIBER> [auth] [testing]

const targetPath = process.argv[2];
const language = process.argv[3] as BACKEND_MENU_LANGUAGE_VALUE | undefined;
const auth = (process.argv[4] as BACKEND_MENU_AUTH_VALUE | undefined) ?? 'NOT_USING';
const testing = (process.argv[5] as BACKEND_MENU_TESTING_VALUE | undefined) ?? 'NOT_USING';
const ai = (process.argv[6] as BACKEND_MENU_AI_VALUE | undefined) ?? 'NOT_USING';

if (!targetPath || !language) {
  console.error(
    'Usage: npx tsx test/helpers/scaffold-backend-fixture.ts <absolute-target-path> <NODE_EXPRESS|GO_FIBER> [auth] [testing] [ai]'
  );
  process.exit(1);
}

process.chdir(path.dirname(targetPath));

const cart: Cart = {
  type: MENU_OPTIONS_LEVEL_1.BackendApi.value,
  projectName: path.basename(targetPath),
  language,
  database: 'JSON_FILE',
  auth,
  testing,
  ai,
  productDescription: 'a CI fixture backend project',
};

await scaffoldBackend(cart);
