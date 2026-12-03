import { spawnSync } from 'child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { dirname, join } from 'path';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { scaffoldKitOnly } from '@src/scaffold/kit-only';
import { KitOnlyCore } from '@src/types';

// Rerunning `beaver --ai` must never reset an existing
// .agents/memory/<agent>/MEMORY.md (legacy bullets or a built per-file index).

vi.mock('nanospinner', () => {
  const spinner = { start: () => spinner, success: () => spinner, error: () => spinner };
  return { createSpinner: () => spinner };
});

const AGENTS = ['dev', 'docs-writer', 'planner', 'advisor'];
const memIndex = (agent: string) => `.agents/memory/${agent}/MEMORY.md`;

const tmpDirs: string[] = [];
const newProject = (): string => {
  const dir = mkdtempSync(join(tmpdir(), 'beaver-kit-rerun-'));
  tmpDirs.push(dir);
  return dir;
};

const cartFor = (dir: string, projectType = 'GENERIC'): KitOnlyCore =>
  ({
    type: 'KIT_ONLY',
    targetDirectory: dir,
    projectName: 'rerun-demo',
    projectType,
    productDescription: 'demo',
  }) as unknown as KitOnlyCore;

const read = (dir: string, rel: string): string => readFileSync(join(dir, rel), 'utf-8');
const put = (dir: string, rel: string, content: string): void => {
  mkdirSync(dirname(join(dir, rel)), { recursive: true });
  writeFileSync(join(dir, rel), content, 'utf-8');
};
const node = (dir: string, script: string, args: string[] = []) =>
  spawnSync(process.execPath, [join(dir, script), ...args], { cwd: dir, encoding: 'utf-8' });

let exitSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
  // A process.exit must never kill the run: turn it into a throw.
  exitSpy = vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
    throw new Error(`process.exit(${code})`);
  }) as never);
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(() => {
  for (const dir of tmpDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('scaffoldKitOnly rerun keeps agent memory indexes', () => {
  it('first run creates all four MEMORY.md equal to the rendered seed', async () => {
    const dir = newProject();
    await scaffoldKitOnly(cartFor(dir));
    for (const agent of AGENTS) {
      const content = read(dir, memIndex(agent));
      expect(content).toContain(`# ${agent}`);
      expect(content).toContain('_(no entries yet)_');
    }
    // Seed is identical per agent apart from the agent name.
    expect(read(dir, memIndex('dev')).replace('dev', 'X')).toBe(read(dir, memIndex('planner')).replace('planner', 'X'));
  });

  it('rerun keeps a legacy MEMORY.md byte-identical (CRLF) and an empty one empty', async () => {
    const dir = newProject();
    await scaffoldKitOnly(cartFor(dir));
    const legacy = '# dev\r\n\r\n- old bullet one\r\n- old bullet two\r\n';
    put(dir, memIndex('dev'), legacy);
    put(dir, memIndex('planner'), '');
    await scaffoldKitOnly(cartFor(dir));
    expect(readFileSync(join(dir, memIndex('dev'))).equals(Buffer.from(legacy, 'utf-8'))).toBe(true);
    expect(read(dir, memIndex('planner'))).toBe('');
    // Untouched siblings are not rewritten either.
    expect(read(dir, memIndex('advisor'))).toContain('_(no entries yet)_');
  });

  it('rerun keeps a per-file entry and its built index, and the validator still exits 0', async () => {
    const dir = newProject();
    await scaffoldKitOnly(cartFor(dir));
    put(
      dir,
      '.agents/memory/dev/some-fact.md',
      '---\nname: some-fact\ndescription: A durable gotcha worth keeping.\ntype: gotcha\nkeywords: [alpha, beta]\nupdated: 2026-11-29\n---\n\nBody.\n'
    );
    const build = node(dir, '.beaver/scripts/build-memory-index.mjs');
    expect(build.status, build.stdout + build.stderr).toBe(0);
    const builtIndex = read(dir, memIndex('dev'));
    expect(builtIndex).toContain('some-fact');

    await scaffoldKitOnly(cartFor(dir));

    expect(read(dir, memIndex('dev'))).toBe(builtIndex);
    expect(read(dir, '.agents/memory/dev/some-fact.md')).toContain('name: some-fact');
    const validate = node(dir, '.beaver/scripts/validate-structure.mjs');
    expect(validate.status, validate.stdout + validate.stderr).toBe(0);
  });

  it('a missing MEMORY.md is recreated', async () => {
    const dir = newProject();
    await scaffoldKitOnly(cartFor(dir));
    const seed = read(dir, memIndex('advisor'));
    rmSync(join(dir, memIndex('advisor')));
    await scaffoldKitOnly(cartFor(dir));
    expect(read(dir, memIndex('advisor'))).toBe(seed);
  });

  it('non-memory kit files (AGENTS.md) are still overwritten', async () => {
    const dir = newProject();
    await scaffoldKitOnly(cartFor(dir));
    const rendered = read(dir, 'AGENTS.md');
    put(dir, 'AGENTS.md', 'user edits');
    await scaffoldKitOnly(cartFor(dir));
    expect(read(dir, 'AGENTS.md')).toBe(rendered);
  });

  it('rerun overwrites .claude/settings.json and leaves .claude/settings.local.json byte-identical', async () => {
    const dir = newProject();
    await scaffoldKitOnly(cartFor(dir));
    const rendered = read(dir, '.claude/settings.json');
    const local = '{\r\n  "permissions": { "allow": ["Bash(mine*)"] }\r\n}\r\n';
    put(dir, '.claude/settings.local.json', local);
    put(dir, '.claude/settings.json', '{ "permissions": { "deny": ["Bash(custom*)"] } }');
    await scaffoldKitOnly(cartFor(dir));
    expect(read(dir, '.claude/settings.json')).toBe(rendered);
    expect(read(dir, '.claude/settings.json')).not.toContain('Bash(custom*)');
    expect(readFileSync(join(dir, '.claude/settings.local.json')).equals(Buffer.from(local, 'utf-8'))).toBe(true);
  });

  it('a per-entry file such as .agents/memory/dev/x.md is untouched', async () => {
    const dir = newProject();
    await scaffoldKitOnly(cartFor(dir));
    put(dir, '.agents/memory/dev/x.md', 'mine');
    await scaffoldKitOnly(cartFor(dir));
    expect(read(dir, '.agents/memory/dev/x.md')).toBe('mine');
  });

  it('rerun never touches a pre-existing .codex/hooks.json or .agents/skills/ file', async () => {
    const dir = newProject();
    const hooks = '{\r\n  "hooks": "mine"\r\n}\r\n';
    const skill = '---\nname: x\n---\n\nUser skill é.\n';
    put(dir, '.codex/hooks.json', hooks);
    put(dir, '.agents/skills/x/SKILL.md', skill);
    await scaffoldKitOnly(cartFor(dir));
    await scaffoldKitOnly(cartFor(dir));
    expect(readFileSync(join(dir, '.codex/hooks.json')).equals(Buffer.from(hooks, 'utf-8'))).toBe(true);
    expect(readFileSync(join(dir, '.agents/skills/x/SKILL.md')).equals(Buffer.from(skill, 'utf-8'))).toBe(true);
  });

  it('a non-EEXIST failure is reported as failure', async () => {
    const dir = newProject();
    // .agents/memory/dev is a file, so MEMORY.md under it cannot be created.
    put(dir, '.agents/memory/dev', 'not a directory');
    await expect(scaffoldKitOnly(cartFor(dir))).rejects.toThrow('process.exit(1)');
    expect(exitSpy).toHaveBeenCalledWith(1);
  });
});

describe('scaffoldKitOnly Backend project type keeps agent memory indexes on rerun', () => {
  it('first run writes the Backend kit; rerun keeps a legacy index byte-identical and the validator exits 0', async () => {
    const dir = newProject();
    await scaffoldKitOnly(cartFor(dir, 'BACKEND'));
    expect(read(dir, '.claude/skills/rerun-demo-conventions/SKILL.md')).toContain('rerun-demo');
    expect(read(dir, memIndex('dev'))).toContain('_(no entries yet)_');
    const legacy = '# dev\r\n\r\n- old bullet\r\n';
    put(dir, memIndex('dev'), legacy);
    await scaffoldKitOnly(cartFor(dir, 'BACKEND'));
    expect(readFileSync(join(dir, memIndex('dev'))).equals(Buffer.from(legacy, 'utf-8'))).toBe(true);
    const validate = node(dir, '.beaver/scripts/validate-structure.mjs');
    expect(validate.status, validate.stdout + validate.stderr).toBe(0);
  });
});
