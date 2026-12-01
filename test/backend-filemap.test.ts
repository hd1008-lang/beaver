import { describe, expect, it } from 'vitest';
import { getBackendFileMap } from '@src/scaffold/backend/templates/backend-map';
import { backendReadmeTemplate } from '@src/scaffold/backend/templates/readme';
import { backendNextSteps } from '@src/scaffold/backend/templates/next-steps';
import { envExampleTemplate } from '@src/scaffold/backend/templates/env-example';
import { backendGitignoreTemplate } from '@src/scaffold/backend/templates/gitignore';
import { getDockerFileMap } from '@src/scaffold/shared/docker';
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

// Language-aware shared templates (Phase 05 step B): the Node output must stay
// exactly what it was before the language parameter existed.
describe('backend shared templates (language-aware)', () => {
  const goCart = (auth: BACKEND_MENU_AUTH_VALUE, testing: BACKEND_MENU_TESTING_VALUE): BackendCore => ({
    ...makeCart(auth, testing),
    language: 'GO_FIBER',
  });
  const stepsText = (cart: BackendCore): string =>
    backendNextSteps(cart)
      .map((line) => line.text)
      .join('\n');

  it('Node next steps are the original lines', () => {
    expect(stepsText(makeCart('NOT_USING', 'NOT_USING'))).toBe(
      [
        '',
        'Next steps:',
        '  cd my-api',
        '  cp .env.example .env',
        '  npm install',
        '  npm run dev',
        '',
        '  Or with Docker (compose reads .env):',
        '    cp .env.example .env   # skip if already done',
        '    docker compose up --build',
        '',
      ].join('\n')
    );
    expect(stepsText(makeCart('JWT', 'NOT_USING'))).toContain(
      '  # set JWT_SECRET in .env (32+ random characters, see README)'
    );
  });

  for (const auth of AUTHS) {
    it(`Go next steps and README have no npm/node commands (${auth})`, () => {
      const cart = goCart(auth, 'STANDARD');
      const steps = stepsText(cart);
      const readme = backendReadmeTemplate(cart);
      expect(steps).toContain('go run ./cmd/server');
      expect(steps).toContain('cp .env.example .env');
      expect(readme).toContain('go run ./cmd/server');
      for (const text of [steps, readme]) {
        expect(text).not.toMatch(/\bnpm\b|\bnpx\b|\bnode\b|package\.json/i);
      }
      if (auth === 'NOT_USING') {
        expect(steps).not.toMatch(/jwt/i);
        expect(readme).not.toMatch(/jwt/i);
      } else {
        expect(steps).toContain('openssl rand -hex 32');
        expect(readme).toContain('RandomNumberGenerator');
        expect(readme).not.toContain('Get-Random');
      }
    });
  }

  it('Go .env.example uses PORT=8080 and node-free secret instructions', () => {
    expect(envExampleTemplate(false, 'GO_FIBER')).toMatch(/^PORT=8080$/m);
    const jwt = envExampleTemplate(true, 'GO_FIBER');
    expect(jwt).toMatch(/^PORT=8080$/m);
    expect(jwt).toContain('openssl rand -hex 32');
    expect(jwt).toMatch(/^JWT_SECRET=$/m);
    expect(jwt).not.toMatch(/\bnode\b/);
    expect(envExampleTemplate(false, 'GO_FIBER')).not.toMatch(/jwt/i);
    expect(envExampleTemplate(false, 'NODE_EXPRESS')).toMatch(/^PORT=3000$/m);
  });

  it('Go .gitignore has no Node entries, anchored binaries, and the env rules', () => {
    const ignore = backendGitignoreTemplate(true, 'GO_FIBER');
    expect(ignore).not.toMatch(/node_modules|dist\/|npm-debug/);
    expect(ignore.split('\n')).toEqual(
      expect.arrayContaining(['/server', '/server.exe', '/bin/', '.env', '.env.production', '.env.staging', '*.tmp', 'data/users.json'])
    );
    expect(ignore.split('\n')).not.toContain('server');
    expect(ignore.indexOf('.env.staging')).toBeLessThan(ignore.indexOf('!.env.example'));
    expect(backendGitignoreTemplate(false, 'GO_FIBER')).not.toContain('users.json');
  });
});

// Go + Fiber v3 (Phase 05): separate describe so the Node snapshots above stay put.
describe('backend filemap (Go + Fiber v3)', () => {
  const goCart = (
    auth: BACKEND_MENU_AUTH_VALUE,
    testing: BACKEND_MENU_TESTING_VALUE,
    projectName = 'my-api'
  ): BackendCore => ({ ...makeCart(auth, testing, projectName), language: 'GO_FIBER' });
  const goMap = (auth: BACKEND_MENU_AUTH_VALUE, testing: BACKEND_MENU_TESTING_VALUE, projectName = 'my-api') =>
    [...getBackendFileMap(goCart(auth, testing, projectName))].sort((a, b) =>
      a.relativePath.localeCompare(b.relativePath)
    );
  const importsOf = (content: string): string[] =>
    [...content.matchAll(/"(example\.com\/[^"]*)"/g)].map((m) => m[1]);

  const GO_BASE_PATHS = [
    '.env.example',
    '.gitignore',
    'cmd/server/main.go',
    'go.mod',
    'go.sum',
    'internal/config/config.go',
    'internal/httperr/httperr.go',
    'internal/jsonrepo/note.go',
    'internal/note/handler.go',
    'internal/note/input.go',
    'internal/note/note.go',
    'internal/note/repository.go',
    'internal/server/middleware.go',
    'internal/server/server.go',
    'internal/store/jsonstore.go',
  ];
  const GO_AUTH_PATHS = [
    'internal/auth/handler.go',
    'internal/auth/middleware.go',
    'internal/auth/password.go',
    'internal/auth/token.go',
    'internal/jsonrepo/user.go',
    'internal/user/user.go',
  ];
  const GO_TESTING_PATHS = [
    'internal/config/config_test.go',
    'internal/note/input_test.go',
    'internal/server/server_test.go',
    'internal/store/jsonstore_test.go',
  ];
  const GO_AUTH_TESTING_PATHS = ['internal/auth/auth_test.go', 'internal/server/auth_test.go'];

  for (const { auth, testing } of AUTHS.flatMap((a) => TESTINGS.map((t) => ({ auth: a, testing: t })))) {
    describe(`GO_FIBER-${auth}-${testing}`, () => {
      const files = goMap(auth, testing);
      const paths = files.map((f) => f.relativePath);
      const goFiles = files.filter((f) => f.relativePath.endsWith('.go'));

      it('snapshot', () => {
        expect(files).toMatchSnapshot();
      });

      it('has exactly the expected path set', () => {
        const expected = [
          ...GO_BASE_PATHS,
          ...(auth === 'JWT' ? GO_AUTH_PATHS : []),
          ...(testing === 'STANDARD' ? GO_TESTING_PATHS : []),
          ...(auth === 'JWT' && testing === 'STANDARD' ? GO_AUTH_TESTING_PATHS : []),
        ].sort((a, b) => a.localeCompare(b));
        expect(paths).toEqual(expected);
      });

      it('has no duplicate paths and no Node files', () => {
        expect(new Set(paths).size).toBe(paths.length);
        expect(paths).not.toContain('package.json');
        expect(paths).not.toContain('tsconfig.json');
        expect(paths.filter((p) => p.endsWith('.ts'))).toEqual([]);
      });

      // data/db.json is added by scaffoldBackend (src/scaffold/backend/index.ts), not by this map.
      it('does not contain data/db.json (a root builder file)', () => {
        expect(paths).not.toContain('data/db.json');
      });

      it('go.mod pins fiber and godotenv, directive go 1.26.0, no toolchain line', () => {
        const mod = contentOf(files, 'go.mod');
        expect(mod).toContain('github.com/gofiber/fiber/v3 v3.7.0');
        expect(mod).toContain('github.com/joho/godotenv v1.5.1');
        expect(mod).toMatch(/^go 1\.26\.0$/m);
        expect(mod).not.toMatch(/^toolchain /m);
      });

      it('config and .env.example default to PORT 8080', () => {
        expect(contentOf(files, '.env.example')).toMatch(/^PORT=8080$/m);
        expect(contentOf(files, '.env.example')).not.toMatch(/3000/);
        expect(contentOf(files, 'internal/config/config.go')).toMatch(/defaultPort\s+= 8080/);
      });

      it('go sources use one module path consistently, LF line endings, and tab indentation', () => {
        const mod = contentOf(files, 'go.mod').match(/^module (\S+)$/m)?.[1] ?? '';
        expect(mod).toBe('example.com/my-api');
        for (const file of goFiles) {
          expect(file.content, file.relativePath).not.toContain('\r');
          expect(file.content, file.relativePath).not.toMatch(/^ +\S/m);
          for (const imported of importsOf(file.content)) {
            expect(imported === mod || imported.startsWith(`${mod}/`), `${file.relativePath}: ${imported}`).toBe(true);
          }
        }
      });

      if (testing === 'NOT_USING') {
        it('emits no _test.go files', () => {
          expect(paths.filter((p) => p.endsWith('_test.go'))).toEqual([]);
        });
      }

      if (auth === 'NOT_USING') {
        it('mentions jwt nowhere (files, paths, README, next steps; go.sum module column only)', () => {
          for (const file of files) {
            expect(file.relativePath).not.toMatch(/jwt/i);
            const text =
              file.relativePath === 'go.sum'
                ? file.content
                    .split('\n')
                    .map((l) => l.split(' ')[0])
                    .join('\n')
                : file.content;
            expect(text, file.relativePath).not.toMatch(/jwt/i);
          }
          const cart = goCart(auth, testing);
          expect(backendReadmeTemplate(cart)).not.toMatch(/jwt/i);
          expect(backendNextSteps(cart).map((l) => l.text).join('\n')).not.toMatch(/jwt/i);
        });
      }

      it('go.mod and go.sum do not depend on the cart', () => {
        const base = goMap('NOT_USING', 'NOT_USING');
        expect(contentOf(files, 'go.mod')).toBe(contentOf(base, 'go.mod'));
        expect(contentOf(files, 'go.sum')).toBe(contentOf(base, 'go.sum'));
      });
    });
  }

  describe('ignore rules and secret instructions', () => {
    it('.gitignore: env rules before the example exception, anchored binaries', () => {
      for (const auth of AUTHS) {
        const lines = contentOf(goMap(auth, 'NOT_USING'), '.gitignore').split('\n');
        expect(lines).toEqual(
          expect.arrayContaining(['.env', '.env.production', '.env.staging', '!.env.example', '*.tmp', '/server', '/server.exe', '/bin/'])
        );
        expect(lines.indexOf('.env.production')).toBeLessThan(lines.indexOf('!.env.example'));
        expect(lines.indexOf('.env.staging')).toBeLessThan(lines.indexOf('!.env.example'));
        expect(lines).not.toContain('server');
        expect(lines).not.toContain('node_modules');
        expect(lines.includes('data/users.json')).toBe(auth === 'JWT');
      }
    });

    it('JWT secret instructions never need node', () => {
      const env = contentOf(goMap('JWT', 'NOT_USING'), '.env.example');
      const readme = backendReadmeTemplate(goCart('JWT', 'NOT_USING'));
      expect(env).toContain('openssl rand -hex 32');
      expect(env).toMatch(/^JWT_SECRET=$/m);
      expect(readme).toContain('openssl rand -hex 32');
      for (const text of [env, readme]) {
        expect(text).not.toMatch(/\bnode\b|randomBytes/i);
        expect(text).not.toContain('Get-Random');
      }
    });

    it('Dockerfile and compose agree on port 8080', () => {
      const docker = getDockerFileMap({ projectName: 'my-api', language: 'GO_FIBER', mode: 'backend' });
      expect(contentOf(docker, 'Dockerfile')).toContain('EXPOSE 8080');
      expect(contentOf(docker, 'Dockerfile')).toContain('PORT=8080');
      expect(contentOf(docker, 'docker-compose.yml')).toMatch(/:8080"/);
      expect(contentOf(docker, 'docker-compose.yml')).not.toMatch(/\b3000\b/);
    });
  });

  describe('module path', () => {
    const modFor = (projectName: string): string =>
      contentOf(getBackendFileMap(goCart('JWT', 'STANDARD', projectName)), 'go.mod').match(/^module (\S+)$/m)?.[1] ?? '';

    it('is derived from the project name, safe against stdlib and rejected elements', () => {
      expect(modFor('MyAPI')).toBe('example.com/myapi');
      expect(modFor('_x')).toBe('example.com/x');
      expect(modFor('-x')).toBe('example.com/x');
      expect(modFor('__')).toBe('example.com/app');
      expect(modFor('net')).toBe('example.com/net');
      expect(modFor('vendor')).toBe('example.com/vendor-app');
      expect(modFor('con')).toBe('example.com/con-app');
    });

    it('every import in every Go file uses the derived module path', () => {
      for (const name of ['MyAPI', '_x', '__', 'net', 'vendor', 'con']) {
        const mod = modFor(name);
        for (const file of getBackendFileMap(goCart('JWT', 'STANDARD', name)).filter((f) =>
          f.relativePath.endsWith('.go')
        )) {
          for (const imported of importsOf(file.content)) {
            expect(imported === mod || imported.startsWith(`${mod}/`), `${name} ${file.relativePath}: ${imported}`).toBe(true);
          }
        }
      }
    });
  });
});
