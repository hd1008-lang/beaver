import { describe, expect, it } from 'vitest';
import { getFullstackFileMap } from '@src/scaffold/fullstack/templates/fullstack-map';
import { toReactViteCart, toBackendCart, npmBaseName } from '@src/scaffold/fullstack/templates/carts';
import { fullstackNextSteps } from '@src/scaffold/fullstack/templates/next-steps';
import { getFsdFileMap } from '@src/scaffold/react-vite/templates/fsd-layout';
import { getBprFileMap } from '@src/scaffold/react-vite/templates/bpr-layout';
import { getBackendFileMap } from '@src/scaffold/backend/templates/backend-map';
import { GO_SECRET_OPENSSL, GO_SECRET_POWERSHELL } from '@src/scaffold/backend/templates/secret-instructions';
import { MENU_OPTIONS_LEVEL_1 } from '@src/constants';
import {
  FullstackCore,
  BACKEND_MENU_LANGUAGE_VALUE,
  BACKEND_MENU_AUTH_VALUE,
  BACKEND_MENU_TESTING_VALUE,
  REACT_MENU_LAYOUT_VALUE,
} from '@src/types';

// Coverage for getFullstackFileMap: the four {language} x {layout} combos in full, plus the
// auth x testing matrix on each for the structural (path / collision) assertions. Every row
// of the plan's path-collision audit is an assertion here, because prefix() deliberately
// does not dedupe.

type Files = { relativePath: string; content: string }[];

const LANGUAGES: BACKEND_MENU_LANGUAGE_VALUE[] = ['GO_FIBER', 'NODE_EXPRESS'];
const LAYOUTS: REACT_MENU_LAYOUT_VALUE[] = ['FSD', 'BPR'];
const AUTHS: BACKEND_MENU_AUTH_VALUE[] = ['NOT_USING', 'JWT'];
const TESTINGS: BACKEND_MENU_TESTING_VALUE[] = ['NOT_USING', 'STANDARD'];

const makeCart = (
  language: BACKEND_MENU_LANGUAGE_VALUE,
  layout: REACT_MENU_LAYOUT_VALUE,
  auth: BACKEND_MENU_AUTH_VALUE = 'NOT_USING',
  testing: BACKEND_MENU_TESTING_VALUE = 'NOT_USING',
  projectName = 'my-app'
): FullstackCore => ({
  type: MENU_OPTIONS_LEVEL_1.Fullstack.value,
  projectName,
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
  ai: 'NOT_USING',
  productDescription: 'a test fullstack project',
});

const contentOf = (files: Files, relativePath: string): string => {
  const file = files.find((f) => f.relativePath === relativePath);
  if (!file) throw new Error(`missing ${relativePath}`);
  return file.content;
};

const pathsOf = (files: Files): string[] => files.map((f) => f.relativePath);
const jsonOf = (files: Files, relativePath: string) => JSON.parse(contentOf(files, relativePath));

const DOCKER_ROOT_FILES = [
  'Dockerfile',
  'docker-compose.yml',
  '.dockerignore',
  'scripts/docker-entrypoint.sh',
  '.gitattributes',
];
const DOCKER_BASENAMES = /(^|\/)(Dockerfile|docker-compose\.yml|\.dockerignore|docker-entrypoint\.sh|\.gitattributes)$/;

const PORT = { GO_FIBER: 8080, NODE_EXPRESS: 3000 } as const;

const combos = LANGUAGES.flatMap((language) =>
  LAYOUTS.map((layout) => ({ name: `${language}-${layout}`, language, layout }))
);

describe('fullstack filemap', () => {
  for (const { name, language, layout } of combos) {
    describe(name, () => {
      const isNode = language === 'NODE_EXPRESS';

      // The structural rows hold for every auth x testing variant of the combo.
      for (const auth of AUTHS) {
        for (const testing of TESTINGS) {
          describe(`auth=${auth} testing=${testing}`, () => {
            const cart = makeCart(language, layout, auth, testing);
            const files = getFullstackFileMap(cart);
            const paths = pathsOf(files);

            it('has no duplicate relativePath', () => {
              expect(new Set(paths).size).toBe(paths.length);
            });

            it('package.json names are all different (workspace-name collision is a hard npm failure)', () => {
              const pkgPaths = paths.filter((p) => p === 'package.json' || p.endsWith('/package.json'));
              expect(pkgPaths.sort()).toEqual(
                isNode ? ['package.json', 'server/package.json', 'web/package.json'] : ['web/package.json']
              );
              const names = pkgPaths.map((p) => jsonOf(files, p).name as string);
              expect(new Set(names).size).toBe(names.length);
              expect(jsonOf(files, 'web/package.json').name).toBe('my-app-web');
              if (isNode) {
                expect(jsonOf(files, 'package.json').name).toBe('my-app');
                expect(jsonOf(files, 'server/package.json').name).toBe('my-app-server');
              }
            });

            it('tsconfig.json lives at web/ and (Node) server/, never at the root', () => {
              const tsconfigs = paths.filter((p) => p.endsWith('tsconfig.json') && p.split('/').length === 2);
              expect(paths).not.toContain('tsconfig.json');
              expect(paths).toContain('web/tsconfig.json');
              expect(paths.includes('server/tsconfig.json')).toBe(isNode);
              expect(tsconfigs.sort()).toEqual(isNode ? ['server/tsconfig.json', 'web/tsconfig.json'] : ['web/tsconfig.json']);
            });

            it('.gitignore at web/, server/ and root; .env.example at server/ and root only', () => {
              expect(paths.filter((p) => p.endsWith('.gitignore')).sort()).toEqual([
                '.gitignore',
                'server/.gitignore',
                'web/.gitignore',
              ]);
              expect(paths.filter((p) => p.endsWith('.env.example')).sort()).toEqual(['.env.example', 'server/.env.example']);
            });

            it('data/db.json is at the root and not under server/ or web/', () => {
              expect(paths).toContain('data/db.json');
              expect(paths.filter((p) => p.endsWith('db.json'))).toEqual(['data/db.json']);
              expect(jsonOf(files, 'data/db.json')).toEqual({ notes: [] });
            });

            it('Docker files exist only at the root', () => {
              for (const file of DOCKER_ROOT_FILES) expect(paths).toContain(file);
              expect(paths.filter((p) => DOCKER_BASENAMES.test(p) && !DOCKER_ROOT_FILES.includes(p))).toEqual([]);
            });

            it(isNode ? 'has a workspaces root package.json' : 'has no root package.json, no root go.mod', () => {
              if (isNode) {
                const root = jsonOf(files, 'package.json');
                expect(root.workspaces).toEqual(['web', 'server']);
                expect(root.private).toBe(true);
              } else {
                expect(paths).not.toContain('package.json');
                expect(paths).not.toContain('go.mod');
                expect(paths).toContain('server/go.mod');
                expect(paths.filter((p) => p.endsWith('go.mod'))).toEqual(['server/go.mod']);
              }
            });

            it('web/ is the unmodified FE map and server/ the unmodified BE map', () => {
              const feCart = toReactViteCart(cart);
              const fe = layout === 'FSD' ? getFsdFileMap(feCart) : getBprFileMap(feCart);
              const be = getBackendFileMap(toBackendCart(cart));
              const web = files.filter((f) => f.relativePath.startsWith('web/'));
              const server = files.filter((f) => f.relativePath.startsWith('server/'));
              expect(web).toEqual(fe.map((f) => ({ ...f, relativePath: `web/${f.relativePath}` })));
              expect(server).toEqual(be.map((f) => ({ ...f, relativePath: `server/${f.relativePath}` })));
            });

            it('wires FE to BE with CORS + VITE_API_URL, never a Vite dev proxy', () => {
              expect(contentOf(files, 'web/vite.config.ts')).not.toMatch(/proxy/i);
              expect(contentOf(files, 'server/.env.example')).toContain('CORS_ORIGIN=http://localhost:5173');
              expect(contentOf(files, 'README.md')).toContain('VITE_API_URL=http://localhost:' + PORT[language]);
            });

            it('all five parts agree on the server port', () => {
              const port = PORT[language];
              expect(contentOf(files, 'server/.env.example')).toMatch(new RegExp(`^PORT=${port}$`, 'm'));
              expect(contentOf(files, 'docker-compose.yml')).toContain(`:${port}"`);
              expect(contentOf(files, 'Dockerfile')).toContain(`EXPOSE ${port}`);
              expect(contentOf(files, 'Dockerfile')).toContain('STATIC_DIR=/app/web/dist');
              expect(contentOf(files, 'README.md')).toContain(`container listens on port ${port}`);
              const other = PORT[isNode ? 'GO_FIBER' : 'NODE_EXPRESS'];
              expect(contentOf(files, 'docker-compose.yml')).not.toContain(`:${other}"`);
              expect(contentOf(files, 'README.md')).not.toContain(`localhost:${other}`);
            });

            it('root .gitignore ignores env files before the .env.example negation, users file and temp files', () => {
              const lines = contentOf(files, '.gitignore').split('\n');
              const negation = lines.indexOf('!.env.example');
              expect(negation).toBeGreaterThan(-1);
              for (const pattern of ['.env', '.env.local', '.env.production', '.env.staging']) {
                const at = lines.indexOf(pattern);
                expect(at, pattern).toBeGreaterThan(-1);
                expect(at, pattern).toBeLessThan(negation);
              }
              expect(lines).toContain('data/users.json');
              expect(lines).toContain('data/*.tmp');
              expect(lines).not.toContain('data/');
              expect(lines).not.toContain('data/db.json');
            });

            it('README and next steps put both cp lines before docker compose up --build', () => {
              const readme = contentOf(files, 'README.md');
              const dockerAt = readme.indexOf('docker compose up --build');
              expect(readme.indexOf('cp .env.example .env')).toBeGreaterThan(-1);
              expect(readme.indexOf('cp .env.example .env')).toBeLessThan(dockerAt);
              expect(readme.lastIndexOf('cp server/.env.example server/.env', dockerAt)).toBeGreaterThan(-1);

              const steps = fullstackNextSteps(cart).map((l) => l.text);
              const stepDocker = steps.findIndex((t) => t.includes('docker compose up --build'));
              const stepCpRoot = steps.findIndex((t) => t.includes('cp .env.example .env'));
              const stepCpServer = steps.findIndex((t) => t.includes('cp server/.env.example server/.env'));
              expect(stepDocker).toBeGreaterThan(-1);
              expect(stepCpRoot).toBeGreaterThan(-1);
              expect(stepCpServer).toBeGreaterThan(-1);
              expect(stepCpRoot).toBeLessThan(stepDocker);
              expect(stepCpServer).toBeLessThan(stepDocker);
              expect(steps.filter((t) => t.trim() !== '').pop()).toContain('docker compose up --build');
            });

            if (auth === 'JWT') {
              it('reminds to set JWT_SECRET (Go reuses the shared secret commands)', () => {
                const readme = contentOf(files, 'README.md');
                const steps = fullstackNextSteps(cart).map((l) => l.text).join('\n');
                expect(readme).toContain('JWT_SECRET');
                expect(steps).toContain('JWT_SECRET');
                expect(contentOf(files, 'server/.env.example')).toMatch(/^JWT_SECRET=$/m);
                if (!isNode) {
                  for (const text of [readme, steps]) {
                    expect(text).toContain(GO_SECRET_OPENSSL);
                    expect(text).toContain(GO_SECRET_POWERSHELL);
                  }
                }
                // The JWT_SECRET reminder sits before the compose command.
                expect(readme.indexOf('JWT_SECRET')).toBeLessThan(readme.indexOf('docker compose up --build'));
                const stepLines = fullstackNextSteps(cart).map((l) => l.text);
                expect(stepLines.findIndex((t) => t.includes('JWT_SECRET'))).toBeLessThan(
                  stepLines.findIndex((t) => t.includes('docker compose up --build'))
                );
              });
            } else {
              it('mentions jwt nowhere (paths, contents, README, next steps)', () => {
                for (const file of files) {
                  expect(file.relativePath).not.toMatch(/jwt/i);
                  expect(file.content, file.relativePath).not.toMatch(/jwt/i);
                }
                expect(fullstackNextSteps(cart).map((l) => l.text).join('\n')).not.toMatch(/jwt/i);
              });
            }

            if (testing === 'STANDARD') {
              it("web/test/tsconfig.json extends '../tsconfig.json' and it still resolves inside web/", () => {
                const testTsconfig = jsonOf(files, 'web/test/tsconfig.json');
                expect(testTsconfig.extends).toBe('../tsconfig.json');
                const resolved = new URL(testTsconfig.extends, 'file:///web/test/tsconfig.json').pathname;
                expect(paths).toContain(resolved.slice(1));
              });

              it(isNode ? 'root has a test script' : 'Go server ships _test.go files', () => {
                if (isNode) {
                  expect(jsonOf(files, 'package.json').scripts.test).toContain('test:run');
                } else {
                  expect(paths.some((p) => p.startsWith('server/') && p.endsWith('_test.go'))).toBe(true);
                }
              });
            } else {
              it('emits no testing files', () => {
                expect(paths.filter((p) => p.startsWith('web/test/') || p.endsWith('_test.go'))).toEqual([]);
                expect(contentOf(files, 'README.md')).not.toContain('## Tests');
                if (isNode) expect(jsonOf(files, 'package.json').scripts.test).toBeUndefined();
              });
            }
          });
        }
      }

      it('emits no Beaver Kit when ai is NOT_USING', () => {
        const kitish = pathsOf(getFullstackFileMap(makeCart(language, layout, 'JWT', 'STANDARD'))).filter(
          (p) => p === 'AGENTS.md' || p === 'CLAUDE.md' || p.includes('.agents/') || p.includes('.claude/') || p.includes('.beaver/')
        );
        expect(kitish).toEqual([]);
      });

      // One kit at the root covers web/ and server/; nothing kit-shaped is nested.
      for (const auth of AUTHS) {
        for (const testing of TESTINGS) {
          describe(`kit auth=${auth} testing=${testing}`, () => {
            const cart = { ...makeCart(language, layout, auth, testing), ai: 'CLAUDE' as const };
            const files = getFullstackFileMap(cart);
            const paths = pathsOf(files);
            const hasTestWriter = isNode && testing === 'STANDARD';
            const guard = contentOf(files, '.beaver/scripts/agent-guard-core.mjs');

            it('has no duplicate relativePath', () => {
              expect(new Set(paths).size).toBe(paths.length);
            });

            it('has exactly one AGENTS.md, at the root', () => {
              expect(paths.filter((p) => p === 'AGENTS.md' || p.endsWith('/AGENTS.md'))).toEqual(['AGENTS.md']);
              expect(paths.filter((p) => p === 'CLAUDE.md' || p.endsWith('/CLAUDE.md'))).toEqual(['CLAUDE.md']);
            });

            it('has no kit files under web/ or server/', () => {
              expect(paths.filter((p) => /^(web|server)\/(AGENTS\.md|CLAUDE\.md|\.claude\/|\.agents\/|\.beaver\/)/.test(p))).toEqual([]);
            });

            it('has kit files at the root only', () => {
              for (const p of paths.filter((x) => /(^|\/)(\.claude|\.agents|\.beaver)\//.test(x))) {
                expect(p, p).toMatch(/^(\.claude|\.agents|\.beaver)\//);
              }
              for (const p of ['.claude/settings.json', '.claude/agents/dev.md', '.agents/memory/dev/MEMORY.md', '.beaver/scripts/validate-structure.mjs']) {
                expect(paths).toContain(p);
              }
            });

            it("root scripts/docker-entrypoint.sh does not collide with the kit's .beaver/scripts/", () => {
              expect(paths.filter((p) => p === 'scripts/docker-entrypoint.sh')).toHaveLength(1);
              expect(paths.filter((p) => p.startsWith('scripts/'))).toEqual(['scripts/docker-entrypoint.sh']);
              expect(paths).toContain('.beaver/scripts/validate-structure.mjs');
            });

            it('dev scope starts with web/ and lists server/ in the emitted guard', () => {
              expect(guard).toMatch(/"dev":\s*\[\s*"web\/",\s*"server\/"/);
            });

            it(hasTestWriter ? 'Node + testing has a test-writer scoped to web/test/ first' : 'has no test-writer', () => {
              expect(paths.includes('.claude/agents/test-writer.md')).toBe(hasTestWriter);
              if (hasTestWriter) {
                expect(guard).toMatch(/"test-writer":\s*\[\s*"web\/test\/",\s*"server\/test\/"/);
              } else {
                expect(guard).not.toContain('test-writer');
              }
            });

            it('names both halves, the contract rule and the CORS rule', () => {
              const agents = contentOf(files, 'AGENTS.md');
              expect(agents).toContain('Never import across `web/` ↔ `server/`');
              expect(agents).toContain('VITE_API_URL');
              expect(agents).toContain('CORS_ORIGIN');
              expect(agents).toContain('## Agent Routing');
              expect(agents).toContain('PARK RULE');
              expect(agents).toContain(isNode ? 'server/src/index.ts' : 'server/cmd/server/main.go');
              const skill = contentOf(files, `.claude/skills/my-app-conventions/SKILL.md`);
              expect(skill).toContain('Never import across `web/` ↔ `server/`');
              expect(skill).toContain('VITE_API_URL');
            });

            it('is cart-conditional: no auth words without auth, no other-language words', () => {
              const kitFiles = files.filter((f) => /^(AGENTS\.md|CLAUDE\.md|\.claude\/|\.agents\/|\.beaver\/docs\/)/.test(f.relativePath));
              const text = kitFiles.map((f) => f.content).join('\n');
              if (auth === 'NOT_USING') expect(text).not.toMatch(/jwt/i);
              if (isNode) expect(text).not.toMatch(/fiber|go\.mod|\.go\b/i);
              else expect(text).not.toMatch(/express|supertest/i);
              if (testing === 'NOT_USING') expect(text).not.toMatch(/test:run|go test|supertest/);
            });

            it('seed doc passes the emitted flow and layer enums', () => {
              const spec = contentOf(files, '.beaver/docs/features/notes/notes.spec.en.md');
              expect(spec).toMatch(/^flow: api$/m);
              expect(spec).toMatch(/^layer: _cross$/m);
              expect(contentOf(files, '.beaver/docs/_template.md')).toContain('web');
            });
          });
        }
      }
    });
  }

  describe('Node and Go share the language-independent root files', () => {
    it('root .gitignore, .env.example and data/db.json are identical across languages', () => {
      const node = getFullstackFileMap(makeCart('NODE_EXPRESS', 'FSD'));
      const go = getFullstackFileMap(makeCart('GO_FIBER', 'FSD'));
      for (const p of ['.gitignore', '.env.example', 'data/db.json']) {
        expect(contentOf(go, p)).toBe(contentOf(node, p));
      }
      expect(contentOf(node, '.env.example')).toMatch(/APP_PORT=8282/);
      expect(contentOf(node, '.env.example')).toMatch(/HOST_UID=1000/);
      expect(contentOf(node, '.env.example')).toMatch(/HOST_GID=1000/);
    });
  });

  describe('workspace names for awkward project names', () => {
    for (const language of LANGUAGES) {
      for (const projectName of ['MyApp', '_x', '-lead', 'web', 'server', 'A']) {
        it(`${language} "${projectName}" yields valid, distinct npm names`, () => {
          const files = getFullstackFileMap(makeCart(language, 'FSD', 'NOT_USING', 'NOT_USING', projectName));
          const names = files
            .filter((f) => f.relativePath === 'package.json' || /^(web|server)\/package\.json$/.test(f.relativePath))
            .map((f) => JSON.parse(f.content).name as string);
          expect(new Set(names).size).toBe(names.length);
          for (const n of names) expect(n).toMatch(/^[a-z0-9][a-z0-9._-]*$/);
        });
      }
    }

    it('npmBaseName falls back for an all-separator name', () => {
      expect(npmBaseName('MyApp')).toBe('myapp');
      expect(npmBaseName('__')).toBe('app');
    });
  });
});
