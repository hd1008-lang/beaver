import { spawnSync } from 'child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { dirname, join } from 'path';
import { pathToFileURL } from 'url';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { getBackendFileMap } from '@src/scaffold/backend/templates/backend-map';
import { backendSlug, getBackendKitFileMap } from '@src/scaffold/backend/templates/kit-setup';
import { getBackendSkeletonKitFileMap } from '@src/scaffold/kit-only/templates/backend-skeleton';
import { MENU_OPTIONS_LEVEL_1 } from '@src/constants';
import { BackendCore, BACKEND_MENU_AUTH_VALUE, BACKEND_MENU_TESTING_VALUE, KitOnlyCore } from '@src/types';
import { goModTemplate } from '@src/scaffold/backend/templates/go/go-mod';
import { FileMap } from '@src/scaffold/utils';

// Backend kit adapter (phase 06, Node half): getBackendKitFileMap wired into
// getBackendFileMap behind ai !== 'NOT_USING', plus the `beaver --ai` Backend
// skeleton. The emitted validators and agent-guard-core are run for real.

const AUTHS: BACKEND_MENU_AUTH_VALUE[] = ['NOT_USING', 'JWT'];
const TESTINGS: BACKEND_MENU_TESTING_VALUE[] = ['NOT_USING', 'STANDARD'];

const makeCart = (
  auth: BACKEND_MENU_AUTH_VALUE,
  testing: BACKEND_MENU_TESTING_VALUE,
  ai: 'CLAUDE' | 'NOT_USING' = 'CLAUDE',
  projectName = 'my-api',
  language: BackendCore['language'] = 'NODE_EXPRESS'
): BackendCore => ({
  type: MENU_OPTIONS_LEVEL_1.BackendApi.value,
  projectName,
  language,
  database: 'JSON_FILE',
  auth,
  testing,
  ai,
  productDescription: 'a test backend',
});

const combos = AUTHS.flatMap((auth) =>
  TESTINGS.map((testing) => ({ name: `${auth}-${testing}`, auth, testing }))
);

const sortedPaths = (files: FileMap): string[] => files.map((f) => f.relativePath).sort();
const fileOf = (files: FileMap, relativePath: string) => {
  const file = files.find((f) => f.relativePath === relativePath);
  if (!file) throw new Error(`missing ${relativePath}`);
  return file;
};

const KIT_BASE_PATHS = [
  '.agents/memory/advisor/MEMORY.md',
  '.agents/memory/dev/MEMORY.md',
  '.agents/memory/docs-writer/MEMORY.md',
  '.agents/memory/planner/MEMORY.md',
  '.beaver/backlog/README.md',
  '.beaver/docs/INDEX.md',
  '.beaver/docs/README.md',
  '.beaver/docs/_template.md',
  '.beaver/docs/features/notes/notes.spec.en.md',
  '.beaver/plans/README.md',
  '.beaver/scripts/_docs-shared.mjs',
  '.beaver/scripts/agent-guard-core.mjs',
  '.beaver/scripts/audit-log.mjs',
  '.beaver/scripts/build-docs-index.mjs',
  '.beaver/scripts/build-memory-index.mjs',
  '.beaver/scripts/command-guard-core.mjs',
  '.beaver/scripts/docs-first-reminder.sh',
  '.beaver/scripts/lint-docs-frontmatter.mjs',
  '.beaver/scripts/validate-plans.mjs',
  '.beaver/scripts/validate-structure.mjs',
  '.claude/agents/advisor.md',
  '.claude/agents/dev.md',
  '.claude/agents/docs-writer.md',
  '.claude/agents/planner.md',
  '.claude/agents/scout.md',
  '.claude/scripts/agent-guard.mjs',
  '.claude/scripts/command-guard.mjs',
  '.claude/settings.json',
  '.claude/skills/my-api-conventions/SKILL.md',
  '.claude/skills/my-api-docs/SKILL.md',
  '.claude/skills/my-api-memory-retro/SKILL.md',
  'AGENTS.md',
  'CLAUDE.md',
];
const KIT_TESTING_PATHS = [
  '.agents/memory/test-writer/MEMORY.md',
  '.claude/agents/test-writer.md',
  '.claude/skills/my-api-test-author/SKILL.md',
];

const DEV_SCOPE = [
  'src/',
  'test/',
  'package.json',
  'package-lock.json',
  'tsconfig.json',
  'vitest.config.ts',
  '.env.example',
  '.gitignore',
  '.dockerignore',
  'Dockerfile',
  'docker-compose.yml',
  'README.md',
  '.github/',
  '.beaver/backlog/',
  '.beaver/plans/',
];
const SKELETON_DEV_SCOPE = [
  'src/',
  'internal/',
  'cmd/',
  'test/',
  'package.json',
  'package-lock.json',
  'tsconfig.json',
  'vitest.config.ts',
  'go.mod',
  'go.sum',
  '.env.example',
  '.gitignore',
  '.dockerignore',
  'Dockerfile',
  'docker-compose.yml',
  'README.md',
  '.github/',
  '.beaver/backlog/',
  '.beaver/plans/',
];

// Paths no agent scope may ever cover (the guard matches by prefix).
const FORBIDDEN_PATHS = [
  '.beaver/scripts/agent-guard-core.mjs',
  '.beaver/scripts/validate-structure.mjs',
  '.claude/settings.json',
  '.claude/scripts/agent-guard.mjs',
  '.env',
  'data/db.json',
];

const tmpDirs: string[] = [];
const writeMap = (files: FileMap): string => {
  const root = mkdtempSync(join(tmpdir(), 'beaver-backend-kit-'));
  tmpDirs.push(root);
  for (const { relativePath, content } of files) {
    const abs = join(root, relativePath);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, content, 'utf-8');
  }
  return root;
};
const runNode = (root: string, script: string) =>
  spawnSync(process.execPath, [join(root, script)], { cwd: root, encoding: 'utf-8' });

type CheckWritePermission = (
  agentType: string,
  filePath: string,
  cwd: string
) => { decision: 'allow' | 'deny' | 'pass' };
type GuardModule = { checkWritePermission: CheckWritePermission; WRITE_SCOPES: Record<string, string[]> };
const loadGuard = async (root: string): Promise<GuardModule> =>
  (await import(pathToFileURL(join(root, '.beaver/scripts/agent-guard-core.mjs')).href)) as GuardModule;

afterEach(() => {
  vi.useRealTimers();
});

afterAll(() => {
  for (const dir of tmpDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('getBackendKitFileMap (Node)', () => {
  for (const { name, auth, testing } of combos) {
    describe(name, () => {
      const kit = getBackendKitFileMap(makeCart(auth, testing));
      const all = getBackendFileMap(makeCart(auth, testing));

      it('emits the exact kit path list', () => {
        const expected = [...KIT_BASE_PATHS, ...(testing === 'STANDARD' ? KIT_TESTING_PATHS : [])].sort();
        expect(sortedPaths(kit)).toEqual(expected);
      });

      it('has no duplicate relativePath in the wired backend map', () => {
        const paths = all.map((f) => f.relativePath);
        expect(new Set(paths).size).toBe(paths.length);
        expect(sortedPaths(all)).toEqual(
          [...sortedPaths(getBackendFileMap(makeCart(auth, testing, 'NOT_USING'))), ...sortedPaths(kit)].sort()
        );
      });

      it('ai NOT_USING output is exactly the plain map (no kit paths)', () => {
        const plain = getBackendFileMap(makeCart(auth, testing, 'NOT_USING'));
        const paths = plain.map((f) => f.relativePath);
        expect(paths.some((p) => p.startsWith('.beaver/') || p.startsWith('.claude/') || p === 'AGENTS.md')).toBe(false);
        expect(plain.length + kit.length).toBe(all.length);
      });

      it('has no unresolved {{token}} left in any file', () => {
        for (const f of all) {
          // The audit/guard scripts legitimately contain "{{" only as JS; kit tokens never survive.
          expect(f.content, f.relativePath).not.toMatch(/\{\{[A-Za-z]+\}\}/);
        }
      });

      it('every .json file parses', () => {
        for (const f of all.filter((x) => x.relativePath.endsWith('.json'))) {
          expect(() => JSON.parse(f.content), f.relativePath).not.toThrow();
        }
      });

      it(auth === 'JWT' ? 'mentions JWT and the auth flow/layer' : 'never mentions jwt anywhere', () => {
        const hits = all.filter((f) => /jwt/i.test(f.content)).map((f) => f.relativePath);
        if (auth === 'JWT') {
          expect(hits).toContain('AGENTS.md');
          expect(fileOf(kit, '.beaver/scripts/_docs-shared.mjs').content).toContain('"auth"');
        } else {
          expect(hits).toEqual([]);
          expect(fileOf(kit, '.beaver/scripts/_docs-shared.mjs').content).not.toContain('"auth"');
        }
      });

      it(testing === 'STANDARD' ? 'has test-writer and the test-author skill' : 'has no testing text at all', () => {
        // Shared guard/validator scripts name test-writer generically (they serve every
        // project type); the generated documents and agents are what the cart controls.
        const hits = kit.filter(
          (f) => !f.relativePath.startsWith('.beaver/scripts/') && /vitest|supertest|npm test|test-writer|test-author/i.test(f.content)
        );
        if (testing === 'STANDARD') {
          expect(hits.map((f) => f.relativePath)).toEqual(
            expect.arrayContaining(['AGENTS.md', '.claude/agents/test-writer.md'])
          );
        } else {
          expect(hits.map((f) => f.relativePath)).toEqual([]);
        }
      });

      it('dev scope matches exactly and test-writer is test/ only', async () => {
        const root = writeMap(kit);
        const { WRITE_SCOPES } = await loadGuard(root);
        expect(WRITE_SCOPES.dev).toEqual(DEV_SCOPE);
        if (testing === 'STANDARD') {
          expect(WRITE_SCOPES['test-writer']).toEqual(['test/']);
        } else {
          expect(WRITE_SCOPES).not.toHaveProperty('test-writer');
        }
        for (const [agent, prefixes] of Object.entries(WRITE_SCOPES)) {
          if (agent !== 'dev' && agent !== 'test-writer') continue;
          for (const forbidden of FORBIDDEN_PATHS) {
            expect(
              prefixes.some((p) => forbidden.startsWith(p)),
              `${agent} scope covers ${forbidden}`
            ).toBe(false);
          }
        }
      });

      it('emitted guard allows/denies the expected paths', async () => {
        const root = writeMap(kit);
        const { checkWritePermission } = await loadGuard(root);
        const cwd = '/proj';
        expect(checkWritePermission('dev', 'src/app.ts', cwd).decision).toBe('allow');
        expect(checkWritePermission('dev', '/proj/test/api/x.test.ts', cwd).decision).toBe('allow');
        expect(checkWritePermission('dev', '.beaver/plans/x/00-overview.md', cwd).decision).toBe('allow');
        for (const forbidden of FORBIDDEN_PATHS) {
          expect(checkWritePermission('dev', forbidden, cwd).decision, forbidden).toBe('deny');
        }
        if (testing === 'STANDARD') {
          expect(checkWritePermission('test-writer', 'test/api/x.test.ts', cwd).decision).toBe('allow');
          expect(checkWritePermission('test-writer', 'src/app.ts', cwd).decision).toBe('deny');
        }
      });

      it('emitted validate-structure and lint-docs-frontmatter exit 0 in a real tree', () => {
        const root = writeMap(all);
        for (const script of ['.beaver/scripts/validate-structure.mjs', '.beaver/scripts/lint-docs-frontmatter.mjs']) {
          const res = runNode(root, script);
          expect(res.status, `${script}\n${res.stdout}\n${res.stderr}`).toBe(0);
        }
      });
    });
  }

  it('full content snapshot (JWT + STANDARD, fixed clock)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-15T12:00:00Z'));
    const kit = getBackendKitFileMap(makeCart('JWT', 'STANDARD'));
    expect([...kit].sort((a, b) => a.relativePath.localeCompare(b.relativePath))).toMatchSnapshot();
  });

  it('seed doc carries today in its frontmatter (clock is read at render time)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-15T12:00:00Z'));
    const doc = fileOf(getBackendKitFileMap(makeCart('NOT_USING', 'NOT_USING')), '.beaver/docs/features/notes/notes.spec.en.md');
    expect(doc.content).toContain('updated: 2026-01-15');
  });

  it('Fullstack-style ai NOT_USING renders no kit files', () => {
    const paths = getBackendFileMap(makeCart('JWT', 'STANDARD', 'NOT_USING')).map((f) => f.relativePath);
    expect(paths).not.toContain('AGENTS.md');
  });
});

// ---------------------------------------------------------------------------
// Go + Fiber half (phase 06): same wiring, no test-writer ever (R1).
// ---------------------------------------------------------------------------

const GO_DEV_SCOPE = [
  'internal/',
  'cmd/',
  'go.mod',
  'go.sum',
  '.env.example',
  '.gitignore',
  '.dockerignore',
  'Dockerfile',
  'docker-compose.yml',
  'README.md',
  '.github/',
  '.beaver/backlog/',
  '.beaver/plans/',
];

const GO_APP_PATHS = (auth: BACKEND_MENU_AUTH_VALUE, testing: BACKEND_MENU_TESTING_VALUE): string[] => [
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
  ...(auth === 'JWT'
    ? [
        'internal/auth/handler.go',
        'internal/auth/middleware.go',
        'internal/auth/password.go',
        'internal/auth/token.go',
        'internal/jsonrepo/user.go',
        'internal/user/user.go',
      ]
    : []),
  ...(testing === 'STANDARD'
    ? [
        'internal/config/config_test.go',
        'internal/note/input_test.go',
        'internal/server/server_test.go',
        'internal/store/jsonstore_test.go',
        ...(auth === 'JWT' ? ['internal/auth/auth_test.go', 'internal/server/auth_test.go'] : []),
      ]
    : []),
];

const goCart = (auth: BACKEND_MENU_AUTH_VALUE, testing: BACKEND_MENU_TESTING_VALUE, ai: 'CLAUDE' | 'NOT_USING' = 'CLAUDE', name = 'my-api') =>
  makeCart(auth, testing, ai, name, 'GO_FIBER');

// The Go-specific documents: project part of AGENTS.md, dev agent, conventions skill, seed doc.
const goDocs = (kit: FileMap, slug = 'my-api'): { path: string; text: string }[] => [
  { path: 'AGENTS.md (project part)', text: projectPart(fileOf(kit, 'AGENTS.md').content) },
  { path: 'dev.md', text: fileOf(kit, '.claude/agents/dev.md').content },
  { path: 'conventions', text: fileOf(kit, `.claude/skills/${slug}-conventions/SKILL.md`).content },
  { path: 'seed doc', text: fileOf(kit, '.beaver/docs/features/notes/notes.spec.en.md').content },
];

describe('getBackendKitFileMap (Go)', () => {
  for (const { name, auth, testing } of combos) {
    describe(name, () => {
      const kit = getBackendKitFileMap(goCart(auth, testing));
      const all = getBackendFileMap(goCart(auth, testing));

      it('emits the exact kit path list, never a test-writer or test-author', () => {
        expect(sortedPaths(kit)).toEqual([...KIT_BASE_PATHS].sort());
        expect(sortedPaths(kit).some((p) => /test-writer|test-author/.test(p))).toBe(false);
      });

      it('wired map is the exact Go app + kit path list, no duplicates, no package.json', () => {
        const paths = all.map((f) => f.relativePath);
        expect(new Set(paths).size).toBe(paths.length);
        expect(sortedPaths(all)).toEqual([...GO_APP_PATHS(auth, testing), ...KIT_BASE_PATHS].sort());
        expect(paths.some((p) => /package(-lock)?\.json$/.test(p))).toBe(false);
      });

      it('ai NOT_USING output is exactly the plain Go map', () => {
        const plain = getBackendFileMap(goCart(auth, testing, 'NOT_USING'));
        expect(sortedPaths(plain)).toEqual([...GO_APP_PATHS(auth, testing)].sort());
      });

      it('has no unresolved {{token}} and every .json parses', () => {
        for (const f of all) expect(f.content, f.relativePath).not.toMatch(/\{\{[A-Za-z]+\}\}/);
        for (const f of all.filter((x) => x.relativePath.endsWith('.json'))) {
          expect(() => JSON.parse(f.content), f.relativePath).not.toThrow();
        }
      });

      it(auth === 'JWT' ? 'mentions JWT and has the auth flow and layers' : 'never mentions jwt anywhere', () => {
        const hits = all.filter((f) => /jwt/i.test(f.content)).map((f) => f.relativePath);
        const shared = fileOf(kit, '.beaver/scripts/_docs-shared.mjs').content;
        if (auth === 'JWT') {
          expect(hits).toContain('AGENTS.md');
          expect(shared).toContain('"auth"');
          expect(shared).toContain('"user"');
        } else {
          expect(hits).toEqual([]);
          expect(shared).not.toContain('"auth"');
          expect(shared).not.toContain('"user"');
        }
      });

      it('layer enum covers the real internal/ packages and cmd', () => {
        const shared = fileOf(kit, '.beaver/scripts/_docs-shared.mjs').content;
        const packages = new Set(
          all.map((f) => /^internal\/([a-z]+)\//.exec(f.relativePath)?.[1]).filter((p): p is string => Boolean(p))
        );
        for (const pkg of [...packages, 'cmd', '_cross']) expect(shared, pkg).toContain(`"${pkg}"`);
        expect(packages.has('httperr')).toBe(true);
      });

      it('names no Node stack and no test agent in the Go text', () => {
        for (const { path, text } of goDocs(kit)) {
          expect(text, path).not.toMatch(/\bnpm\b|express|typescript|vitest|supertest|\btsx\b|test-writer|test-author/i);
        }
        for (const f of kit.filter((x) => !x.relativePath.startsWith('.beaver/scripts/'))) {
          expect(f.content, f.relativePath).not.toMatch(/test-writer|test-author/);
        }
      });

      it('states the Go rules, commands, port and pinned versions', () => {
        const agents = projectPart(fileOf(kit, 'AGENTS.md').content);
        for (const needle of [
          '`go run ./cmd/server`',
          '`go build ./...`',
          '`go vet ./...`',
          '`gofmt -l .`',
          'cmd/server/main.go',
          'note.Repository',
          'internal/config',
          'httperr',
          '{ "error": { "code", "message" } }',
          'jsonBody',
          'strings.Clone',
          'url.PathUnescape',
          'pathless',
          'single-process',
          '8080',
          'need Node.js',
          'data/*.json',
        ]) {
          expect(agents, needle).toContain(needle);
        }
        // Pins are read back from the go.mod template: never a second hardcoded copy.
        const goMod = goModTemplate('example.com/x');
        const fiber = /gofiber\/fiber\/v3 (v[\d.]+)/.exec(goMod)![1];
        const godotenv = /joho\/godotenv (v[\d.]+)/.exec(goMod)![1];
        const goVer = /^go (\d+\.\d+)/m.exec(goMod)![1];
        expect(fileOf(all, 'go.mod').content).toContain(`gofiber/fiber/v3 ${fiber}`);
        expect(agents).toContain(`Go ${goVer}+, Fiber ${fiber} (v3), godotenv ${godotenv}`);
      });

      it(testing === 'STANDARD' ? 'dev writes *_test.go itself and runs go test' : 'has no testing text', () => {
        const agents = projectPart(fileOf(kit, 'AGENTS.md').content);
        const dev = fileOf(kit, '.claude/agents/dev.md').content;
        const combined = goDocs(kit).map((d) => d.text).join('\n');
        if (testing === 'STANDARD') {
          expect(agents).toContain('`go test ./...`');
          expect(agents).toContain('## Test Pattern');
          expect(dev).toContain('`*_test.go`');
          expect(dev).toContain('`go test ./...`');
          expect(dev).toContain('there is no separate test agent');
        } else {
          expect(combined).not.toMatch(/go test|_test\.go|testing/i);
        }
      });

      it('dev scope matches exactly, excludes data/scripts/.env, and no test-writer scope exists', async () => {
        const root = writeMap(kit);
        const { WRITE_SCOPES } = await loadGuard(root);
        expect(WRITE_SCOPES.dev).toEqual(GO_DEV_SCOPE);
        expect(WRITE_SCOPES.dev[0]).toBe('internal/');
        expect(WRITE_SCOPES).not.toHaveProperty('test-writer');
        for (const forbidden of [...FORBIDDEN_PATHS, 'data/users.json', 'scripts/docker-entrypoint.sh']) {
          expect(
            WRITE_SCOPES.dev.some((p) => forbidden.startsWith(p)),
            `dev scope covers ${forbidden}`
          ).toBe(false);
        }
      });

      it('emitted guard allows/denies the expected paths', async () => {
        const root = writeMap(kit);
        const { checkWritePermission } = await loadGuard(root);
        const cwd = '/proj';
        for (const ok of ['internal/note/handler.go', '/proj/cmd/server/main.go', 'go.mod', 'go.sum', '.beaver/plans/x/00-overview.md']) {
          expect(checkWritePermission('dev', ok, cwd).decision, ok).toBe('allow');
        }
        for (const bad of [...FORBIDDEN_PATHS, 'src/app.ts', 'data/users.json', 'scripts/docker-entrypoint.sh']) {
          expect(checkWritePermission('dev', bad, cwd).decision, bad).toBe('deny');
        }
      });

      it('emitted validators exit 0 in a real tree (no primary-dir collision)', () => {
        const root = writeMap(all);
        for (const script of [
          '.beaver/scripts/validate-structure.mjs',
          '.beaver/scripts/validate-plans.mjs',
          '.beaver/scripts/lint-docs-frontmatter.mjs',
        ]) {
          const res = runNode(root, script);
          expect(res.status, `${script}\n${res.stdout}\n${res.stderr}`).toBe(0);
        }
      });
    });
  }

  it('full content snapshot (JWT + STANDARD, fixed clock)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-15T12:00:00Z'));
    const kit = getBackendKitFileMap(goCart('JWT', 'STANDARD'));
    expect([...kit].sort((a, b) => a.relativePath.localeCompare(b.relativePath))).toMatchSnapshot();
  });

  it('Node renders contain no .go path', () => {
    for (const { auth, testing } of combos) {
      const paths = getBackendFileMap(makeCart(auth, testing)).map((f) => f.relativePath);
      expect(paths.some((p) => p.endsWith('.go') || p === 'go.mod')).toBe(false);
    }
  });

  it.each(['MyAPI', '_x', '__', 'my-api'])('renders valid skill paths for Go project %s', (projectName) => {
    const kit = getBackendKitFileMap(goCart('JWT', 'STANDARD', 'CLAUDE', projectName));
    const slug = backendSlug(projectName);
    const paths = kit.map((f) => f.relativePath);
    expect(paths).toContain(`.claude/skills/${slug}-conventions/SKILL.md`);
    expect(paths.some((p) => p.includes('test-author'))).toBe(false);
    expect(fileOf(kit, '.claude/agents/dev.md').content).toContain(`\`${slug}-conventions\``);
  });
});

describe('backendSlug', () => {
  it.each([
    ['MyAPI', 'myapi'],
    ['_x', 'x'],
    ['__', 'app'],
    ['my-api', 'my-api'],
    ['my_api_', 'my-api'],
    ['-a-', 'a'],
  ])('%s -> %s', (input, expected) => {
    expect(backendSlug(input)).toBe(expected);
  });

  it.each(['MyAPI', '_x', '__', 'my-api'])('renders valid skill paths for project %s', (projectName) => {
    const kit = getBackendKitFileMap(makeCart('JWT', 'STANDARD', 'CLAUDE', projectName));
    const slug = backendSlug(projectName);
    const paths = kit.map((f) => f.relativePath);
    expect(paths).toContain(`.claude/skills/${slug}-conventions/SKILL.md`);
    expect(paths).toContain(`.claude/skills/${slug}-test-author/SKILL.md`);
    expect(slug).toMatch(/^[a-z0-9][a-z0-9-]*$/);
    expect(fileOf(kit, '.claude/agents/dev.md').content).toContain(`\`${slug}-conventions\``);
  });
});

describe('beaver --ai Backend skeleton', () => {
  const cart = {
    type: MENU_OPTIONS_LEVEL_1.KitOnly.value,
    targetDirectory: '/x',
    projectName: 'My_API',
    projectType: 'BACKEND',
    productDescription: 'an existing backend',
  } as unknown as KitOnlyCore;
  const kit = getBackendSkeletonKitFileMap(cart);

  it('has the routing table, PARK RULE and a language-neutral dev scope', async () => {
    const agents = fileOf(kit, 'AGENTS.md').content;
    expect(agents).toContain('## Agent Routing');
    expect(agents).toContain('**PARK RULE (anti-loop):**');
    expect(sortedPaths(kit)).not.toContain('.claude/agents/test-writer.md');
    const root = writeMap(kit);
    const { WRITE_SCOPES } = await loadGuard(root);
    expect(WRITE_SCOPES.dev).toEqual(SKELETON_DEV_SCOPE);
    for (const forbidden of FORBIDDEN_PATHS) {
      expect(WRITE_SCOPES.dev.some((p) => forbidden.startsWith(p)), forbidden).toBe(false);
    }
  });

  it('does not claim a stack it cannot know', () => {
    for (const f of kit.filter((x) => ['AGENTS.md', '.claude/agents/dev.md', '.claude/skills/my-api-conventions/SKILL.md'].includes(x.relativePath))) {
      expect(f.content, f.relativePath).not.toMatch(/express|fiber|vitest|supertest|jwt|json store|gin\b/i);
    }
    expect(kit.map((f) => f.relativePath)).toContain('.claude/skills/my-api-conventions/SKILL.md');
  });

  it('emitted validators exit 0', () => {
    const root = writeMap(kit);
    for (const script of ['.beaver/scripts/validate-structure.mjs', '.beaver/scripts/lint-docs-frontmatter.mjs']) {
      const res = runNode(root, script);
      expect(res.status, `${script}\n${res.stdout}\n${res.stderr}`).toBe(0);
    }
  });
});

// The kit emits its knowledge base under .beaver/ (baseDir), so adapter-written text
// must never send an agent to a bare docs/ path. The shared Park rule copy is excluded
// (its bare backlog/ paths are tracked in backlog/0027).
const BARE_DOCS = /(^|[^.\w/-])docs\//m;
const withoutParkRule = (content: string): string => content.replace(/## Park rule[\s\S]*?(?=\n## |$)/, '');
const projectPart = (agentsMd: string): string => agentsMd.slice(0, agentsMd.indexOf('**PARK RULE'));

describe('adapter text points at the real .beaver/docs path', () => {
  const adapterFiles = (kit: FileMap, slug: string): { path: string; text: string }[] => {
    const wanted = [
      '.claude/agents/dev.md',
      '.claude/agents/test-writer.md',
      `.claude/skills/${slug}-conventions/SKILL.md`,
      `.claude/skills/${slug}-test-author/SKILL.md`,
    ];
    const files = kit.filter((f) => wanted.includes(f.relativePath)).map((f) => ({ path: f.relativePath, text: withoutParkRule(f.content) }));
    files.push({ path: 'AGENTS.md (project part)', text: projectPart(fileOf(kit, 'AGENTS.md').content) });
    return files;
  };

  for (const { name, auth, testing } of combos) {
    it(`Backend ${name}: no bare docs/ path`, () => {
      for (const { path, text } of adapterFiles(getBackendKitFileMap(makeCart(auth, testing)), 'my-api')) {
        expect(text, path).not.toMatch(BARE_DOCS);
        expect(text.length, path).toBeGreaterThan(0);
      }
      const dev = fileOf(getBackendKitFileMap(makeCart(auth, testing)), '.claude/agents/dev.md').content;
      expect(dev).toContain('`.beaver/docs/INDEX.md`');
    });
  }

  for (const { name, auth, testing } of combos) {
    it(`Backend Go ${name}: no bare docs/ path`, () => {
      const kit = getBackendKitFileMap(goCart(auth, testing));
      for (const { path, text } of adapterFiles(kit, 'my-api')) {
        expect(text, path).not.toMatch(BARE_DOCS);
        expect(text.length, path).toBeGreaterThan(0);
      }
      expect(fileOf(kit, '.claude/agents/dev.md').content).toContain('`.beaver/docs/INDEX.md`');
    });
  }

  it('Backend skeleton: no bare docs/ path', () => {
    const cart = { type: MENU_OPTIONS_LEVEL_1.KitOnly.value, targetDirectory: '/x', projectName: 'my-api', projectType: 'BACKEND', productDescription: 'd' } as unknown as KitOnlyCore;
    for (const { path, text } of adapterFiles(getBackendSkeletonKitFileMap(cart), 'my-api')) {
      expect(text, path).not.toMatch(BARE_DOCS);
    }
  });
});
