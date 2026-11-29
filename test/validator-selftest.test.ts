import { spawnSync } from 'child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { dirname, join } from 'path';
import { afterAll, describe, expect, it } from 'vitest';
import { buildKitFileMap } from '@src/scaffold/shared/kit-setup';
import { FileMap } from '@src/scaffold/utils';
import { beaverParams } from './helpers/beaver-params';

// Emitted-validator self-test (backlog/0012 regression): the validate-plans.mjs
// / validate-structure.mjs / lint-docs-frontmatter.mjs scripts THIS repo emits
// via buildKitFileMap must pass against their own scaffolded output — both
// with LF (as rendered) and with CRLF line endings (Windows checkouts,
// core.autocrlf=true, per backlog/0012).
//
// Uses provider: 'both' WITHOUT `testing` — historically this avoided a
// collision (backlog/0018) where the test-writer agent def shared 'src/' as
// its first writeScope entry with 'dev', tripping validate-structure.mjs's
// primary-owned-directory uniqueness check. backlog/0018 fixed this by
// reordering TEST_WRITER_DEF.writeScope so 'test/' is first (src/scaffold/shared/kit-setup.ts).
// See the `provider: 'both'` + `testing` enabled describe block below for the
// regression test asserting that combination now passes too.

// baseDir: '' — this test validates the scaffolded-project layout (bare
// scripts/ at root), not beaver's own .beaver/-prefixed dogfood render.
const rendered: FileMap = buildKitFileMap({ ...beaverParams, provider: 'both', baseDir: '' });

const tmpDirs: string[] = [];

function writeFileMap(files: FileMap, root: string, transform?: (content: string, relativePath: string) => string): void {
  for (const file of files) {
    const abs = join(root, file.relativePath);
    mkdirSync(dirname(abs), { recursive: true });
    const content = transform ? transform(file.content, file.relativePath) : file.content;
    writeFileSync(abs, content, 'utf-8');
  }
}

function runValidator(root: string, relScriptPath: string): { stdout: string; stderr: string; status: number | null } {
  const result = spawnSync(process.execPath, [join(root, relScriptPath)], {
    cwd: root,
    encoding: 'utf-8',
  });
  return { stdout: result.stdout ?? '', stderr: result.stderr ?? '', status: result.status };
}

const VALIDATORS = [
  'scripts/validate-plans.mjs',
  'scripts/validate-structure.mjs',
  'scripts/lint-docs-frontmatter.mjs',
];

afterAll(() => {
  for (const dir of tmpDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('emitted validators self-test (LF, as rendered)', () => {
  const root = mkdtempSync(join(tmpdir(), 'beaver-validator-selftest-'));
  tmpDirs.push(root);
  writeFileMap(rendered, root);

  for (const script of VALIDATORS) {
    it(`${script} exits 0`, () => {
      const { status, stdout, stderr } = runValidator(root, script);
      expect(status, `${script} failed:\nstdout: ${stdout}\nstderr: ${stderr}`).toBe(0);
    });
  }
});

describe('emitted validators self-test (CRLF .md fixtures, backlog/0012 regression)', () => {
  const root = mkdtempSync(join(tmpdir(), 'beaver-validator-selftest-crlf-'));
  tmpDirs.push(root);
  writeFileMap(rendered, root, (content, relativePath) =>
    relativePath.endsWith('.md') ? content.replace(/\r\n/g, '\n').replace(/\n/g, '\r\n') : content
  );

  for (const script of VALIDATORS) {
    it(`${script} exits 0 against CRLF .md fixtures`, () => {
      const { status, stdout, stderr } = runValidator(root, script);
      expect(status, `${script} failed:\nstdout: ${stdout}\nstderr: ${stderr}`).toBe(0);
    });
  }
});

// backlog/0018 regression: provider: 'both' + testing enabled used to bake a
// test-writer writeScope starting with 'src/' (same primary dir as dev) into
// the emitted scripts/validate-structure.mjs, making it fail against its own
// render with "agents \"dev\" and \"test-writer\" share the same primary
// owned directory \"src/\"". Fixed by reordering TEST_WRITER_DEF.writeScope
// (src/scaffold/shared/kit-setup.ts) so 'test/' is first. This describe
// block is the regression coverage the LF/CRLF blocks above deliberately
// avoided (see the file-level comment).
describe('emitted validators self-test (provider: both + testing enabled, backlog/0018 regression)', () => {
  const renderedWithTesting: FileMap = buildKitFileMap({
    ...beaverParams,
    provider: 'both',
    baseDir: '',
    testing: {
      testWriterAgent: `---
name: test-writer
description: "Test authoring agent — writes tests under test/ only."
model: haiku
---

You are the test-writing agent. You write ONLY under \`test/\`.
`,
      testAuthorSkill: `# test-author skill\n\nMinimal fixture skill content for the backlog/0018 regression test.\n`,
    },
  });

  const root = mkdtempSync(join(tmpdir(), 'beaver-validator-selftest-testing-'));
  tmpDirs.push(root);
  writeFileMap(renderedWithTesting, root);

  it('scripts/validate-structure.mjs exits 0', () => {
    const { status, stdout, stderr } = runValidator(root, 'scripts/validate-structure.mjs');
    expect(status, `scripts/validate-structure.mjs failed:\nstdout: ${stdout}\nstderr: ${stderr}`).toBe(0);
  });
});

// Plan 0019: per-file agent memory (<slug>.md entries + generated MEMORY.md index).
describe('per-file agent memory', () => {
  const MARKER = /MEMORY_INDEX_MARKER =\s*'([^']+)'/.exec(
    rendered.find((f) => f.relativePath === 'scripts/_docs-shared.mjs')!.content
  )![1];
  const BUILD = 'scripts/build-memory-index.mjs';
  const VALIDATE = 'scripts/validate-structure.mjs';
  const ENTRY = 'inquirer-needs-tty';

  function entry(overrides: Record<string, string> = {}): string {
    const fm: Record<string, string> = {
      name: ENTRY,
      description: 'inquirer prompts need a real TTY',
      type: 'gotcha',
      keywords: '[inquirer, tty, stdin]',
      updated: '2026-08-09',
      ...overrides,
    };
    const head = Object.entries(fm).map(([k, v]) => `${k}: ${v}`).join('\n');
    return `---\n${head}\n---\nBody. **Why:** x. **How to apply:** y.\n`;
  }

  // Fresh render whose dev memory dir uses the generated-index format (header only, then built).
  function makeRoot(): string {
    const root = mkdtempSync(join(tmpdir(), 'beaver-validator-selftest-memory-'));
    tmpDirs.push(root);
    writeFileMap(rendered, root);
    writeFileSync(join(root, '.agents/memory/dev/MEMORY.md'), `# dev — Agent Memory\n\n${MARKER}\n`, 'utf-8');
    expect(runValidator(root, BUILD).status).toBe(0);
    return root;
  }

  const entryPath = (root: string) => join(root, '.agents/memory/dev', `${ENTRY}.md`);

  it('build script is idempotent on the fresh render (seeded MEMORY.md files stay byte-identical, nothing skipped)', () => {
    const root = mkdtempSync(join(tmpdir(), 'beaver-validator-selftest-idem-'));
    tmpDirs.push(root);
    writeFileMap(rendered, root);
    const first = runValidator(root, BUILD);
    expect(first.status).toBe(0);
    expect(first.stdout).not.toContain('skip');
    for (const file of rendered.filter((f) => /^\.agents\/memory\/[^/]+\/MEMORY\.md$/.test(f.relativePath))) {
      expect(readFileSync(join(root, file.relativePath), 'utf-8')).toBe(file.content);
    }
  });

  it('(a) valid entry + rebuilt index passes', () => {
    const root = makeRoot();
    writeFileSync(entryPath(root), entry(), 'utf-8');
    expect(runValidator(root, BUILD).status).toBe(0);
    const index = readFileSync(join(root, '.agents/memory/dev/MEMORY.md'), 'utf-8');
    expect(index).toContain(`- [${ENTRY}](${ENTRY}.md) — inquirer prompts need a real TTY — \`inquirer, tty, stdin\``);
    const { status, stdout, stderr } = runValidator(root, VALIDATE);
    expect(status, `stdout: ${stdout}\nstderr: ${stderr}`).toBe(0);
    // running the builder again changes nothing
    expect(runValidator(root, BUILD).status).toBe(0);
    expect(readFileSync(join(root, '.agents/memory/dev/MEMORY.md'), 'utf-8')).toBe(index);
  });

  it('(b) entry added without rebuilding the index fails with "stale index"', () => {
    const root = makeRoot();
    writeFileSync(entryPath(root), entry(), 'utf-8');
    const { status, stderr } = runValidator(root, VALIDATE);
    expect(status).toBe(1);
    expect(stderr).toContain('stale index');
  });

  it('(c) empty keywords fail', () => {
    const root = makeRoot();
    writeFileSync(entryPath(root), entry({ keywords: '[]' }), 'utf-8');
    runValidator(root, BUILD);
    const { status, stderr } = runValidator(root, VALIDATE);
    expect(status).toBe(1);
    expect(stderr).toContain('keywords');
    expect(stderr).not.toContain('stale index');
  });

  it('(d) name not matching the filename slug fails', () => {
    const root = makeRoot();
    writeFileSync(entryPath(root), entry({ name: 'something-else' }), 'utf-8');
    runValidator(root, BUILD);
    const { status, stderr } = runValidator(root, VALIDATE);
    expect(status).toBe(1);
    expect(stderr).toContain('must equal the filename slug');
    expect(stderr).not.toContain('stale index');
  });

  it('(e) marker-less bullet-format MEMORY.md is a legacy WARN, exit 0', () => {
    const root = mkdtempSync(join(tmpdir(), 'beaver-validator-selftest-legacy-'));
    tmpDirs.push(root);
    writeFileMap(rendered, root);
    writeFileSync(join(root, '.agents/memory/dev/MEMORY.md'), '# dev\n\n- an old bullet\n- another bullet\n', 'utf-8');
    const { status, stdout, stderr } = runValidator(root, VALIDATE);
    expect(status).toBe(0);
    expect(stdout + stderr).toContain('legacy format');
    // the builder must not overwrite a legacy index
    const legacyPath = join(root, '.agents/memory/dev/MEMORY.md');
    const before = readFileSync(legacyPath);
    const build = runValidator(root, BUILD);
    expect(build.status).toBe(0);
    expect(build.stdout).toContain('skip dev');
    expect(readFileSync(legacyPath).equals(before)).toBe(true);
  });

  it('(f) CRLF entry + CRLF index passes', () => {
    const root = makeRoot();
    writeFileSync(entryPath(root), entry().replace(/\n/g, '\r\n'), 'utf-8');
    runValidator(root, BUILD);
    const indexPath = join(root, '.agents/memory/dev/MEMORY.md');
    const lf = readFileSync(indexPath, 'utf-8');
    expect(lf).toContain(ENTRY);
    writeFileSync(indexPath, lf.replace(/\n/g, '\r\n'), 'utf-8');
    expect(readFileSync(entryPath(root), 'utf-8')).toContain('\r\n');
    const { status, stdout, stderr } = runValidator(root, VALIDATE);
    expect(status, `stdout: ${stdout}\nstderr: ${stderr}`).toBe(0);
  });
});
