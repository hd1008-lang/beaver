import { describe, expect, it } from 'vitest';
import { getFsdFileMap } from '@src/scaffold/react-vite/templates/fsd-layout';
import { getBprFileMap } from '@src/scaffold/react-vite/templates/bpr-layout';
import { gitignoreTemplate } from '@src/scaffold/react-vite/templates/gitignore';
import { MENU_OPTIONS_LEVEL_1 } from '@src/constants';
import { ReactViteCore } from '@src/types';

// Targeted coverage for react-vite output: the Vitest-only Node engines range
// (backlog 0022), the home unit test's Query wrapper (present only with Query),
// and the .env.production/.env.staging ignore lines (backlog 0026).

const VITEST_ENGINES = '^22.12.0 || ^24.0.0 || >=26.0.0';

const makeCart = (over: Partial<ReactViteCore>): ReactViteCore => ({
  type: MENU_OPTIONS_LEVEL_1.ReactVite.value,
  projectName: 'my-app',
  layout: 'FSD',
  router: 'NOT_USING',
  stateManagement: 'NOT_USING',
  query: 'NOT_USING',
  css: 'NOT_USING',
  linter: 'NOT_USING',
  testing: 'VITEST',
  ai: 'NOT_USING',
  productDescription: 'a test app',
  ...over,
});

const mapFor = (cart: ReactViteCore) =>
  cart.layout === 'FSD' ? getFsdFileMap(cart) : getBprFileMap(cart);

const contentOf = (cart: ReactViteCore, relativePath: string): string => {
  const file = mapFor(cart).find((f) => f.relativePath === relativePath);
  if (!file) throw new Error(`missing ${relativePath}`);
  return file.content;
};

describe('react-vite engines (Vitest only)', () => {
  for (const layout of ['FSD', 'BPR'] as const) {
    it(`${layout}: Vitest sets the Node engines range and vitest 5.1.2`, () => {
      const pkg = JSON.parse(contentOf(makeCart({ layout, testing: 'VITEST' }), 'package.json'));
      expect(pkg.engines).toEqual({ node: VITEST_ENGINES });
      expect(pkg.devDependencies.vitest).toBe('5.1.2');
      expect(pkg.devDependencies['@vitest/coverage-v8']).toBe('5.1.2');
    });

    for (const testing of ['NOT_USING', 'PLAYWRIGHT'] as const) {
      it(`${layout}: ${testing} emits no engines`, () => {
        const pkg = JSON.parse(contentOf(makeCart({ layout, testing }), 'package.json'));
        expect(pkg.engines).toBeUndefined();
      });
    }
  }
});

describe('react-vite home unit test', () => {
  const HOME_TEST = 'test/unit/pages/home.test.tsx';

  for (const layout of ['FSD', 'BPR'] as const) {
    it(`${layout}: with Query wraps in QueryClientProvider and stubs fetch`, () => {
      const test = contentOf(makeCart({ layout, query: 'TANSTACK_QUERY' }), HOME_TEST);
      expect(test).toContain('QueryClientProvider');
      expect(test).toContain('retry: false');
      expect(test).toContain("vi.stubGlobal('fetch'");
      expect(test).toContain('vi.unstubAllGlobals()');
    });

    it(`${layout}: without Query mentions nothing about Query or fetch`, () => {
      const test = contentOf(makeCart({ layout, query: 'NOT_USING' }), HOME_TEST);
      expect(test).not.toMatch(/query|fetch|stubGlobal/i);
    });
  }
});

describe('.gitignore env lines', () => {
  it('react-vite template ignores .env.production and .env.staging before the .env.example exception', () => {
    const lines = gitignoreTemplate().split('\n');
    const example = lines.indexOf('!.env.example');
    for (const line of ['.env.production', '.env.staging']) {
      const idx = lines.indexOf(line);
      expect(idx).toBeGreaterThan(lines.indexOf('.env.*.local'));
      expect(idx).toBeLessThan(example);
    }
    expect(lines).not.toContain('.env.development');
    expect(lines).not.toContain('.env.test');
  });

  for (const layout of ['FSD', 'BPR'] as const) {
    it(`${layout} emits the react-vite .gitignore with both lines`, () => {
      const lines = contentOf(makeCart({ layout }), '.gitignore').split('\n');
      expect(lines).toEqual(expect.arrayContaining(['.env.production', '.env.staging']));
    });
  }
});
