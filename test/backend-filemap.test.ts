import { describe, expect, it } from 'vitest';
import { getBackendFileMap } from '@src/scaffold/backend/templates/backend-map';
import { backendReadmeTemplate } from '@src/scaffold/backend/templates/readme';
import { MENU_OPTIONS_LEVEL_1 } from '@src/constants';
import {
  BackendCore,
  BACKEND_MENU_AUTH_VALUE,
  BACKEND_MENU_TESTING_VALUE,
} from '@src/types';

// Coverage for getBackendFileMap (Node + Express) across the auth x testing
// matrix: path sets, full snapshots, parseable JSON, cart-driven conditionals,
// and the secret-hygiene rules of the generated ignore files.

const AUTHS: BACKEND_MENU_AUTH_VALUE[] = ['NOT_USING', 'JWT'];
const TESTINGS: BACKEND_MENU_TESTING_VALUE[] = ['NOT_USING', 'STANDARD'];

const makeCart = (
  auth: BACKEND_MENU_AUTH_VALUE,
  testing: BACKEND_MENU_TESTING_VALUE,
  projectName = 'my-api'
): BackendCore => ({
  type: MENU_OPTIONS_LEVEL_1.BackendApi.value,
  projectName,
  language: 'NODE_EXPRESS',
  database: 'JSON_FILE',
  auth,
  testing,
  ai: 'NOT_USING',
  productDescription: 'a test backend',
});

const combos = AUTHS.flatMap((auth) =>
  TESTINGS.map((testing) => ({ name: `NODE_EXPRESS-${auth}-${testing}`, auth, testing }))
);

const sortedMap = (auth: BACKEND_MENU_AUTH_VALUE, testing: BACKEND_MENU_TESTING_VALUE) =>
  [...getBackendFileMap(makeCart(auth, testing))].sort((a, b) =>
    a.relativePath.localeCompare(b.relativePath)
  );

const contentOf = (files: { relativePath: string; content: string }[], relativePath: string): string => {
  const file = files.find((f) => f.relativePath === relativePath);
  if (!file) throw new Error(`missing ${relativePath}`);
  return file.content;
};

const BASE_PATHS = [
  '.env.example',
  '.gitignore',
  'package.json',
  'src/app.ts',
  'src/config.ts',
  'src/errors.ts',
  'src/index.ts',
  'src/middleware/error-handler.ts',
  'src/middleware/not-found.ts',
  'src/middleware/request-logger.ts',
  'src/repositories/json/json-note-repository.ts',
  'src/repositories/json/json-store.ts',
  'src/repositories/note-repository.ts',
  'src/routes/health.ts',
  'src/routes/notes.ts',
  'src/types.ts',
  'src/validation.ts',
  'tsconfig.json',
];
const AUTH_PATHS = [
  'src/auth/jwt.ts',
  'src/middleware/require-auth.ts',
  'src/repositories/json/json-user-repository.ts',
  'src/repositories/user-repository.ts',
  'src/routes/auth.ts',
];
const TESTING_PATHS = [
  'test/README.md',
  'test/api/health.test.ts',
  'test/api/notes.test.ts',
  'test/specs/api/notes.spec.md',
  'test/tsconfig.json',
  'vitest.config.ts',
];

describe('backend filemap (Node + Express)', () => {
  for (const { name, auth, testing } of combos) {
    describe(name, () => {
      const files = sortedMap(auth, testing);
      const paths = files.map((f) => f.relativePath);

      it('snapshot', () => {
        expect(files).toMatchSnapshot();
      });

      it('has exactly the expected path set', () => {
        const expected = [
          ...BASE_PATHS,
          ...(auth === 'JWT' ? AUTH_PATHS : []),
          ...(testing === 'STANDARD' ? TESTING_PATHS : []),
          ...(auth === 'JWT' && testing === 'STANDARD' ? ['test/api/auth.test.ts'] : []),
        ].sort((a, b) => a.localeCompare(b));
        expect(paths).toEqual(expected);
      });

      it('has no duplicate paths', () => {
        expect(new Set(paths).size).toBe(paths.length);
      });

      it('every .json file parses', () => {
        for (const file of files.filter((f) => f.relativePath.endsWith('.json'))) {
          expect(() => JSON.parse(file.content), file.relativePath).not.toThrow();
        }
      });

      it('does not contain data/db.json (a root builder file)', () => {
        expect(paths).not.toContain('data/db.json');
      });

      it(testing === 'STANDARD' ? 'sets the Vitest Node engines range' : 'emits no engines', () => {
        const pkg = JSON.parse(contentOf(files, 'package.json'));
        if (testing === 'STANDARD') {
          expect(pkg.engines).toEqual({ node: '^22.12.0 || ^24.0.0 || >=26.0.0' });
          expect(pkg.devDependencies.vitest).toBe('5.1.2');
        } else {
          expect(pkg.engines).toBeUndefined();
        }
      });

      if (testing === 'NOT_USING') {
        it('emits no testing files or dependencies', () => {
          expect(paths.filter((p) => p.startsWith('test/') || p === 'vitest.config.ts')).toEqual([]);
          const pkg = JSON.parse(contentOf(files, 'package.json'));
          expect(JSON.stringify(pkg)).not.toMatch(/vitest|supertest/);
        });
      }

      if (auth === 'NOT_USING') {
        it('mentions jwt nowhere (files, paths, README)', () => {
          for (const file of files) {
            expect(file.relativePath).not.toMatch(/jwt/i);
            expect(file.content, file.relativePath).not.toMatch(/jwt/i);
          }
          expect(backendReadmeTemplate(makeCart(auth, testing))).not.toMatch(/jwt/i);
        });
      }
    });
  }

  describe('generated ignore and env files', () => {
    it('.gitignore ignores .env, temp files, and (JWT only) the users file', () => {
      const withAuth = contentOf(sortedMap('JWT', 'NOT_USING'), '.gitignore').split('\n');
      const withoutAuth = contentOf(sortedMap('NOT_USING', 'NOT_USING'), '.gitignore').split('\n');
      for (const lines of [withAuth, withoutAuth]) {
        expect(lines).toEqual(expect.arrayContaining(['.env', '!.env.example', '*.tmp']));
        expect(lines).toEqual(expect.arrayContaining(['.env.production', '.env.staging']));
        expect(lines.indexOf('.env.staging')).toBeLessThan(lines.indexOf('!.env.example'));
        expect(lines).not.toContain('.env.development');
        expect(lines).not.toContain('.env.test');
      }
      expect(withAuth).toContain('data/users.json');
      expect(withoutAuth).not.toContain('data/users.json');
    });

    it('.env.example ships JWT_SECRET empty with generation instructions, never a placeholder', () => {
      const env = contentOf(sortedMap('JWT', 'NOT_USING'), '.env.example');
      expect(env.split('\n')).toContain('JWT_SECRET=');
      expect(env).toContain('randomBytes(32)');
      expect(env).not.toContain('change-me');
    });

    it('config rejects short or missing secrets without printing the value', () => {
      const config = contentOf(sortedMap('JWT', 'NOT_USING'), 'src/config.ts');
      expect(config).toContain('MIN_JWT_SECRET_LENGTH = 32');
      expect(config).not.toMatch(/\$\{value\}|\+ value\b/);
    });

    it('README documents the secret step for JWT and the .env step before docker compose', () => {
      const readme = backendReadmeTemplate(makeCart('JWT', 'NOT_USING'));
      expect(readme).toContain('randomBytes(32)');
      const dockerSection = readme.indexOf('## Docker');
      expect(dockerSection).toBeGreaterThanOrEqual(0);
      const cpIdx = readme.indexOf('cp .env.example .env', dockerSection);
      const upIdx = readme.indexOf('docker compose up --build', dockerSection);
      expect(cpIdx).toBeGreaterThanOrEqual(0);
      expect(upIdx).toBeGreaterThanOrEqual(0);
      expect(cpIdx).toBeLessThan(upIdx);
    });
  });

  describe('package.json name', () => {
    const nameFor = (projectName: string): string =>
      JSON.parse(contentOf(getBackendFileMap(makeCart('NOT_USING', 'NOT_USING', projectName)), 'package.json')).name;

    it('is sanitized to a valid npm name', () => {
      expect(nameFor('MyAPI')).toBe('myapi');
      expect(nameFor('_x')).toBe('x');
      expect(nameFor('my-api')).toBe('my-api');
      expect(nameFor('__')).toBe('app');
    });
  });
});
