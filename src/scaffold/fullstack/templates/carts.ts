import { FullstackCore, ReactViteCore, BackendCore } from '@src/types';
import { MENU_OPTIONS_LEVEL_1 } from '@src/constants';

// Both halves are built with ai: 'NOT_USING' so neither emits its own Beaver Kit —
// the kit is composed once at the repo root (Phase 08).
//
// The two halves get DISTINCT project names. In the Node variant web/, server/ and the
// root package.json are npm workspaces, and identical workspace names are a hard
// `npm install` failure. npm package names must be lowercase and cannot start with
// '.', '_' or '-' (the backend template applies the same rule to its own name), so the
// base is normalised here — only the FE needs it, since this module cannot touch the
// react-vite templates.
export const npmBaseName = (projectName: string): string =>
  projectName.toLowerCase().replace(/^[._-]+/, '') || 'app';

export const toReactViteCart = (cart: FullstackCore): ReactViteCore => ({
  type: MENU_OPTIONS_LEVEL_1.ReactVite.value,
  projectName: `${npmBaseName(cart.projectName)}-web`,
  layout: cart.layout,
  router: cart.router,
  stateManagement: cart.stateManagement,
  query: cart.query,
  css: cart.css,
  linter: cart.linter,
  testing: cart.testing === 'STANDARD' ? 'VITEST' : 'NOT_USING',
  ai: 'NOT_USING',
  productDescription: cart.productDescription,
});

export const toBackendCart = (cart: FullstackCore): BackendCore => ({
  type: MENU_OPTIONS_LEVEL_1.BackendApi.value,
  projectName: `${npmBaseName(cart.projectName)}-server`,
  language: cart.language,
  database: cart.database,
  auth: cart.auth,
  testing: cart.testing,
  ai: 'NOT_USING',
  productDescription: cart.productDescription,
});
