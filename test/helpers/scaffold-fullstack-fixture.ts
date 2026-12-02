import path from 'path';
import { scaffoldFullstack } from '@src/scaffold/fullstack';
import {
  Cart,
  BACKEND_MENU_LANGUAGE_VALUE,
  BACKEND_MENU_AUTH_VALUE,
  BACKEND_MENU_TESTING_VALUE,
  BACKEND_MENU_AI_VALUE,
  REACT_MENU_LAYOUT_VALUE,
} from '@src/types';
import { MENU_OPTIONS_LEVEL_1 } from '@src/constants';

// Non-interactive scaffold entry point for CI/manual verification. Cloned from
// test/helpers/scaffold-fixture.ts:16-38 — chdir into the target's parent and
// scaffold the basename, mirroring how the interactive CLI is actually invoked
// (scaffoldFullstack resolves cart.projectName relative to process.cwd()).
// Usage: npx tsx test/helpers/scaffold-fullstack-fixture.ts <absolute-target-path> <NODE_EXPRESS|GO_FIBER> [auth] [testing] [layout] [ai]

const targetPath = process.argv[2];
const language = process.argv[3] as BACKEND_MENU_LANGUAGE_VALUE | undefined;
const auth = (process.argv[4] as BACKEND_MENU_AUTH_VALUE | undefined) ?? 'NOT_USING';
const testing = (process.argv[5] as BACKEND_MENU_TESTING_VALUE | undefined) ?? 'NOT_USING';
const layout = (process.argv[6] as REACT_MENU_LAYOUT_VALUE | undefined) ?? 'FSD';
const ai = (process.argv[7] as BACKEND_MENU_AI_VALUE | undefined) ?? 'NOT_USING';

if (!targetPath || !language) {
  console.error(
    'Usage: npx tsx test/helpers/scaffold-fullstack-fixture.ts <absolute-target-path> <NODE_EXPRESS|GO_FIBER> [auth] [testing] [layout] [ai: NOT_USING|CLAUDE]'
  );
  process.exit(1);
}

process.chdir(path.dirname(targetPath));

const cart: Cart = {
  type: MENU_OPTIONS_LEVEL_1.Fullstack.value,
  projectName: path.basename(targetPath),
  layout,
  router: 'TANSTACK_ROUTER',
  stateManagement: 'ZUSTAND',
  query: 'TANSTACK_QUERY',
  css: 'TAILWIND',
  linter: 'BIOME',
  language,
  database: 'JSON_FILE',
  auth,
  testing,
  ai,
  productDescription: 'a CI fixture fullstack project',
};

await scaffoldFullstack(cart);
