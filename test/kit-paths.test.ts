import { spawnSync } from 'child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { dirname, join } from 'path';
import { afterAll, describe, expect, it } from 'vitest';
import { MENU_OPTIONS_LEVEL_1 } from '@src/constants';
import { getBackendFileMap } from '@src/scaffold/backend/templates/backend-map';
import { getChromeExtensionFileMap } from '@src/scaffold/chrome-extension/templates/layout';
import { getBackendSkeletonKitFileMap } from '@src/scaffold/kit-only/templates/backend-skeleton';
import { getChromeExtensionKitFileMap } from '@src/scaffold/kit-only/templates/chrome-extension-skeleton';
import { getGenericKitFileMap } from '@src/scaffold/kit-only/templates/generic-skeleton';
import { getReactViteKitFileMap } from '@src/scaffold/kit-only/templates/react-vite-skeleton';
import { getBprFileMap } from '@src/scaffold/react-vite/templates/bpr-layout';
import { getFsdFileMap } from '@src/scaffold/react-vite/templates/fsd-layout';
import { buildKitFileMap, KitParams } from '@src/scaffold/shared/kit-setup';
import { FileMap } from '@src/scaffold/utils';
import { BackendCore, ChromeExtensionCore, KitOnlyCore, ReactViteCore } from '@src/types';
import { beaverParams, REPO_ROOT } from './helpers/beaver-params';

// Backlog 0027: every knowledge-base path in kit text must point where the file
// really is. Scaffolds render the kit with baseDir '.beaver'.

const reactCart = (layout: 'FSD' | 'BPR', testing: 'VITEST' | 'PLAYWRIGHT' | 'NOT_USING', ai: 'CLAUDE' | 'NOT_USING'): ReactViteCore => ({
  type: MENU_OPTIONS_LEVEL_1.ReactVite.value,
  projectName: 'demo-app',
  layout,
  router: 'TANSTACK_ROUTER',
  stateManagement: 'ZUSTAND',
  query: 'TANSTACK_QUERY',
  css: 'TAILWIND',
  linter: 'BIOME',
  testing,
  ai,
  productDescription: 'a demo app',
});

const chromeCart = (): ChromeExtensionCore => ({
  type: MENU_OPTIONS_LEVEL_1.ChromeExtension.value,
  projectName: 'demo-ext',
  stateManagement: 'ZUSTAND',
  query: 'TANSTACK_QUERY',
  css: 'TAILWIND',
  linter: 'BIOME',
  ai: 'CLAUDE',
  productDescription: 'a demo extension',
} as ChromeExtensionCore);

const backendCart = (testing: 'STANDARD' | 'NOT_USING', ai: 'CLAUDE' | 'NOT_USING' = 'CLAUDE'): BackendCore => ({
  type: MENU_OPTIONS_LEVEL_1.BackendApi.value,
  projectName: 'demo-api',
  language: 'NODE_EXPRESS',
  database: 'JSON_FILE',
  auth: 'JWT',
  testing,
  ai,
  productDescription: 'a demo backend',
});

const kitOnlyCart = (projectType: string): KitOnlyCore =>
  ({
    type: 'KIT_ONLY',
    targetDirectory: '/unused',
    projectName: 'demo-kit',
    projectType,
    productDescription: 'demo',
  }) as unknown as KitOnlyCore;

const renders: Record<string, () => FileMap> = {
  'react-vite FSD vitest ai': () => getFsdFileMap(reactCart('FSD', 'VITEST', 'CLAUDE')),
  'react-vite BPR playwright ai': () => getBprFileMap(reactCart('BPR', 'PLAYWRIGHT', 'CLAUDE')),
  'chrome-extension ai': () => getChromeExtensionFileMap(chromeCart()),
  'backend node testing ai': () => getBackendFileMap(backendCart('STANDARD')),
  'backend node no-testing ai': () => getBackendFileMap(backendCart('NOT_USING')),
  '--ai react-vite': () => getReactViteKitFileMap(kitOnlyCart('REACT_VITE')),
  '--ai chrome-extension': () => getChromeExtensionKitFileMap(kitOnlyCart('CHROME_EXTENSION')),
  '--ai backend': () => getBackendSkeletonKitFileMap(kitOnlyCart('BACKEND')),
  '--ai generic': () => getGenericKitFileMap(kitOnlyCart('GENERIC')),
  'dogfood (beaver)': () => buildKitFileMap(beaverParams),
};

// A path is "bare" when no directory or token precedes the KB root name.
const BARE_KB = /(?<![\w.\/${}<>-])(docs|plans|backlog)\/[\w.<>\/-]*/g;
const BARE_SCRIPT = /(?<![\w.\/${}<>-])scripts\/[\w-]+\.mjs/g;

const lineOf = (content: string, index: number): string => content.slice(content.lastIndexOf('\n', index) + 1, content.indexOf('\n', index)).trim().slice(0, 140);

// Placeholders, generated and optional names that need not exist in a render.
const ALLOWED_MISSING: { test: (p: string) => boolean; why: string }[] = [
  { test: (p) => /[<>*]/.test(p), why: 'placeholder such as <id>, <feature>, <slug>' },
  { test: (p) => p.includes('/.archive'), why: 'created when a plan is archived' },
  { test: (p) => /\/backlog\/(NNNN|\d{4})(-|$)/.test(p), why: 'example backlog id in the README' },
  { test: (p) => /\/docs\/(features|architecture|onboarding)(\/|$)/.test(p), why: 'optional doc folders, created on first spec' },
];

const mentionedPaths = (content: string, prefix: string): string[] => {
  const esc = prefix.replace(/\./g, '\\.');
  const re = new RegExp(`(?<![\\w.\\/-])${esc}(?:docs|plans|backlog|scripts)(?:\\/[\\w.<>*-]+)*\\/?`, 'g');
  return (content.match(re) ?? []).map((p) => p.replace(/[.,;:)]+$/, ''));
};

const existsIn = (paths: Set<string>, p: string): boolean => {
  const clean = p.replace(/\/$/, '');
  if (paths.has(clean)) return true;
  return [...paths].some((x) => x.startsWith(clean + '/'));
};

describe.each(Object.keys(renders))('kit paths: %s', (name) => {
  const files = renders[name]();
  const paths = new Set(files.map((f) => f.relativePath));
  const checked = files;

  it('(a) has no bare docs/, plans/, backlog/ or knowledge-base scripts/*.mjs path', () => {
    const bad: string[] = [];
    for (const f of checked) {
      for (const re of [BARE_KB, BARE_SCRIPT]) {
        for (const m of f.content.matchAll(re)) {
          bad.push(`${f.relativePath}: ${m[0]}  <- ${lineOf(f.content, m.index ?? 0)}`);
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it('(b) every .beaver/... path mentioned exists in the same render', () => {
    const missing: string[] = [];
    for (const f of checked) {
      for (const p of mentionedPaths(f.content, '.beaver/')) {
        if (ALLOWED_MISSING.some((a) => a.test(p))) continue;
        if (existsIn(paths, p)) continue;
        // The dogfood render omits the real knowledge base; accept what is on disk there.
        if (name.startsWith('dogfood') && existsSync(join(REPO_ROOT, p))) continue;
        missing.push(`${f.relativePath}: ${p}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('(c) every node .beaver/scripts/X.mjs command names an emitted script', () => {
    const missing: string[] = [];
    let seen = 0;
    for (const f of checked) {
      for (const m of f.content.matchAll(/node\s+\.beaver\/scripts\/([\w-]+\.mjs)/g)) {
        seen++;
        if (!paths.has(`.beaver/scripts/${m[1]}`)) missing.push(`${f.relativePath}: ${m[0]}`);
      }
    }
    expect(missing).toEqual([]);
    expect(seen).toBeGreaterThan(0);
  });
});

describe('docs-first reminder text', () => {
  it('(e) names the real docs location for baseDir .beaver and for baseDir empty', () => {
    const file = (params: KitParams) =>
      buildKitFileMap(params).find((f) => f.relativePath.endsWith('scripts/docs-first-reminder.sh'))!.content;
    const withBase = file(beaverParams);
    expect(withBase).toContain('Read .beaver/docs/INDEX.md');
    expect(withBase).toContain("'^feature: <feature>' .beaver/docs/ |");
    expect(withBase).toContain('feature folders under .beaver/docs/features/');
    const bare = file(neutralParams(''));
    expect(bare).toContain('Read docs/INDEX.md');
    expect(bare).toContain("'^feature: <feature>' docs/ |");
    expect(bare).not.toContain('.beaver');
  });
});

function neutralParams(baseDir: string): KitParams {
  return {
    projectName: 'neutral',
    slug: 'neutral',
    productDescription: 'a neutral project',
    baseDir,
    flowEnum: ['ui', 'api'],
    layerEnum: ['app', 'shared'],
    reminderTrigger: 'neutral',
    projectSections: '## Stack\n\nplain\n',
    extraRoutingRows: '',
    conventionsSkill: '# conventions\n',
    devAgent: '---\nname: dev\n---\n',
    seedDocs: [],
    testing: { testWriterAgent: '# tw\n', testAuthorSkill: '# ta\n' },
  };
}

describe('baseDir empty render (d)', () => {
  const files = buildKitFileMap(neutralParams(''));
  const paths = new Set(files.map((f) => f.relativePath));

  it('has no .beaver/ and no leading-slash path anywhere', () => {
    const bad: string[] = [];
    for (const f of files) {
      if (f.relativePath.startsWith('/') || f.relativePath.includes('.beaver')) bad.push(`path ${f.relativePath}`);
      for (const m of f.content.matchAll(/\.beaver\b|(?<![\w.\/)-])\/(?:docs|plans|backlog|scripts)\//g)) {
        bad.push(`${f.relativePath}: ${m[0]}  <- ${lineOf(f.content, m.index ?? 0)}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('every bare docs/plans/backlog/scripts path and node command resolves in the render', () => {
    const missing: string[] = [];
    for (const f of files) {
      for (const p of mentionedPaths(f.content, '')) {
        if (ALLOWED_MISSING.some((a) => a.test('/' + p))) continue;
        if (!existsIn(paths, p)) missing.push(`${f.relativePath}: ${p}`);
      }
    }
    expect(missing).toEqual([]);
  });
});

describe('emitted scripts in a real render', () => {
  const dirs: string[] = [];
  afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

  const materialize = (files: FileMap): string => {
    const dir = mkdtempSync(join(tmpdir(), 'beaver-kit-paths-'));
    dirs.push(dir);
    for (const f of files) {
      mkdirSync(dirname(join(dir, f.relativePath)), { recursive: true });
      writeFileSync(join(dir, f.relativePath), f.content);
    }
    return dir;
  };

  it.each([
    ['react-vite', () => getFsdFileMap(reactCart('FSD', 'VITEST', 'CLAUDE'))],
    ['--ai generic', () => getGenericKitFileMap(kitOnlyCart('GENERIC'))],
  ] as [string, () => FileMap][])('(f) %s: build-docs-index writes an INDEX header naming an existing script', (_n, render) => {
    const dir = materialize(render());
    const run = spawnSync(process.execPath, ['.beaver/scripts/build-docs-index.mjs'], { cwd: dir, encoding: 'utf-8' });
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout).toContain('.beaver/docs/INDEX.md updated');
    const index = readFileSync(join(dir, '.beaver/docs/INDEX.md'), 'utf-8');
    const header = index.split('\n').slice(0, 4).join('\n');
    const named = [...header.matchAll(/(\.beaver\/scripts\/[\w-]+\.mjs)/g)].map((m) => m[1]);
    expect(named.length).toBeGreaterThanOrEqual(1);
    for (const p of named) expect(existsSync(join(dir, p)), p).toBe(true);
    const lint = spawnSync(process.execPath, ['.beaver/scripts/lint-docs-frontmatter.mjs'], { cwd: dir, encoding: 'utf-8' });
    expect(lint.status, lint.stderr + lint.stdout).toBe(0);
  });

  it('the shipped docs INDEX seed header already names an existing script', () => {
    const files = getFsdFileMap(reactCart('FSD', 'VITEST', 'CLAUDE'));
    const seed = files.find((f) => f.relativePath === '.beaver/docs/INDEX.md')!.content;
    expect(seed).toContain('.beaver/scripts/build-docs-index.mjs');
  });
});

describe('testing contracts without the kit', () => {
  const none = (files: FileMap) => files.filter((f) => /Traces to|docs\/features/.test(f.content)).map((f) => f.relativePath);

  it('react-vite: no Traces-to line or docs/features mention when ai is off', () => {
    expect(none(getFsdFileMap(reactCart('FSD', 'VITEST', 'NOT_USING')))).toEqual([]);
    expect(none(getBprFileMap(reactCart('BPR', 'PLAYWRIGHT', 'NOT_USING')))).toEqual([]);
  });

  it('backend node: no Traces-to line or docs/features mention when ai is off', () => {
    expect(none(getBackendFileMap(backendCart('STANDARD', 'NOT_USING')))).toEqual([]);
  });

  it('with the kit on, contracts trace to the seeded spec', () => {
    const be = getBackendFileMap(backendCart('STANDARD'));
    const spec = be.find((f) => f.relativePath === 'test/specs/api/notes.spec.md')!.content;
    expect(spec).toContain('Traces to: `.beaver/docs/features/notes/notes.spec.en.md`');
    const rv = getFsdFileMap(reactCart('FSD', 'VITEST', 'CLAUDE'));
    expect(rv.find((f) => f.relativePath === 'test/specs/unit/pages/home.spec.md')!.content).toContain(
      'Traces to: `.beaver/docs/features/home/home.spec.en.md`'
    );
  });
});
