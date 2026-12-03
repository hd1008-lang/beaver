import { BackendCore } from '@src/types';

// Versions verified against the npm registry 2026-08-09 (`npm view <pkg> version`).
// typescript/vitest reuse the existing FE pins (src/scaffold/react-vite/templates/
// package-json.ts) so the two fullstack halves never drift. @types/node is pinned
// to the 22.x line to match the `node:22-bookworm-slim` Docker base tag.
export const backendPackageJsonTemplate = (cart: BackendCore): string => {
  const hasAuth = cart.auth === 'JWT';
  const hasTesting = cart.testing === 'STANDARD';

  const dependencies: Record<string, string> = {
    express: '5.2.1',
    cors: '2.8.6',
    dotenv: '17.4.2',
  };

  const devDependencies: Record<string, string> = {
    typescript: '5.8.3',
    tsx: '4.23.11',
    '@types/node': '22.20.1',
    '@types/express': '5.0.6',
    '@types/cors': '2.8.19',
  };

  if (hasTesting) {
    devDependencies['vitest'] = '5.1.2';
    devDependencies['supertest'] = '7.2.2';
    devDependencies['@types/supertest'] = '7.2.1';
  }

  const scripts: Record<string, string> = {
    dev: 'tsx watch src/index.ts',
    build: 'tsc',
    start: 'node dist/index.js',
  };

  if (hasTesting) {
    scripts['test'] = 'vitest';
    scripts['test:run'] = 'vitest run';
  }

  return JSON.stringify(
    {
      // Only the package.json name is sanitized: npm names must be lowercase and
      // cannot start with '.' or '_' (the directory name keeps the user's casing).
      name: cart.projectName.toLowerCase().replace(/^[._-]+/, '') || 'app',
      private: true,
      version: '0.0.0',
      // vitest 5 requires this Node range and its install crashes on Node 20 (backlog 0022).
      ...(hasTesting ? { engines: { node: '^22.12.0 || ^24.0.0 || >=26.0.0' } } : {}),
      scripts,
      dependencies,
      devDependencies,
    },
    null,
    2
  );
};
