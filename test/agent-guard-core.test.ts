import { pathToFileURL } from 'url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prepareGuardDir } from './helpers/prepare-guard-dir';

// Ports the 12-case Windows/POSIX path matrix from backlog/0011's resolution
// into a permanent test, run against the REAL agent-guard-core.mjs asset
// (kit-assets/scripts/agent-guard-core.mjs, interpolated with the real
// AGENTS registry scopes) rather than a re-implementation.

type CheckWritePermission = (
  agentType: string | undefined,
  filePath: string | undefined,
  cwd: string
) => { decision: 'allow' | 'deny' | 'pass'; reason?: string };

let checkWritePermission: CheckWritePermission;

beforeAll(async () => {
  const dir = prepareGuardDir();
  const mod = (await import(pathToFileURL(dir.agentGuardCore).href)) as {
    checkWritePermission: CheckWritePermission;
  };
  checkWritePermission = mod.checkWritePermission;
});

describe('checkWritePermission — Windows/POSIX path matrix (backlog/0011)', () => {
  it('POSIX absolute path in scope allows (dev -> src/)', () => {
    expect(checkWritePermission('dev', '/repo/src/index.ts', '/repo').decision).toBe('allow');
  });

  it('POSIX absolute path out of scope denies (planner -> src/)', () => {
    expect(checkWritePermission('planner', '/repo/src/index.ts', '/repo').decision).toBe('deny');
  });

  it('POSIX relative path in scope allows (docs-writer -> docs/)', () => {
    expect(checkWritePermission('docs-writer', 'docs/index.md', '').decision).toBe('allow');
  });

  it('POSIX relative path out of scope denies (planner -> src/)', () => {
    expect(checkWritePermission('planner', 'src/index.ts', '').decision).toBe('deny');
  });

  it('Windows backslash absolute path in scope allows (dev -> src/)', () => {
    expect(checkWritePermission('dev', 'C:\\repo\\src\\index.ts', 'C:\\repo').decision).toBe('allow');
  });

  it('Windows backslash absolute path out of scope denies (planner -> src/)', () => {
    expect(checkWritePermission('planner', 'C:\\repo\\src\\index.ts', 'C:\\repo').decision).toBe('deny');
  });

  it('Windows forward-slash drive-letter path in scope allows (planner -> plans/)', () => {
    expect(checkWritePermission('planner', 'C:/repo/plans/x.md', 'C:/repo').decision).toBe('allow');
  });

  it('Windows drive-letter cwd stripping is case-insensitive', () => {
    expect(checkWritePermission('planner', 'c:/repo/plans/x.md', 'C:/repo').decision).toBe('allow');
  });

  it('.agents/memory/<agent>/ is implicitly allowed even for read-only agents (POSIX)', () => {
    expect(checkWritePermission('advisor', '/repo/.agents/memory/advisor/MEMORY.md', '/repo').decision).toBe('allow');
  });

  it('.agents/memory/<agent>/ is implicitly allowed even for read-only agents (Windows)', () => {
    expect(checkWritePermission('scout', 'C:\\repo\\.agents\\memory\\scout\\MEMORY.md', 'C:\\repo').decision).toBe(
      'allow'
    );
  });

  it('per-file memory: own non-MEMORY.md entry allows, another agent\'s dir denies', () => {
    expect(
      checkWritePermission('planner', '/repo/.agents/memory/planner/inquirer-needs-tty.md', '/repo').decision
    ).toBe('allow');
    expect(checkWritePermission('planner', '/repo/.agents/memory/dev/inquirer-needs-tty.md', '/repo').decision).toBe(
      'deny'
    );
  });

  it('read-only agent (empty writeScope) denies any other write', () => {
    expect(checkWritePermission('advisor', '/repo/src/index.ts', '/repo').decision).toBe('deny');
  });

  it('missing/unknown agent_type passes through', () => {
    expect(checkWritePermission(undefined, '/repo/src/index.ts', '/repo').decision).toBe('pass');
    expect(checkWritePermission('some-unregistered-agent', '/repo/src/index.ts', '/repo').decision).toBe('pass');
  });

  it('missing file path passes through', () => {
    expect(checkWritePermission('dev', undefined, '/repo').decision).toBe('pass');
  });
});

// backlog/0028: scope and memory checks run on a resolved path, so `..` cannot
// climb out of a permitted prefix. All rows call the function only; no real write.
type Row = [agent: string, path: string, cwd: string, expected: 'allow' | 'deny'];
const ALL = ['dev', 'docs-writer', 'planner', 'advisor', 'scout'];

describe('checkWritePermission — traversal and path forms (backlog/0028)', () => {
  const rows: Row[] = [
    // The reported bypasses.
    ['dev', 'src/../.claude/settings.json', 'C:/proj', 'deny'],
    ['dev', 'src/../.env', 'C:/proj', 'deny'],
    ['dev', 'plans/../scripts/x.mjs', '/repo', 'deny'],
    ['dev', 'C:/proj/src/../.claude/settings.json', 'C:/proj', 'deny'],
    ['dev', 'C:\\proj\\src\\..\\.claude\\settings.json', 'C:\\proj', 'deny'],
    ['advisor', '.agents/memory/advisor/../../../.claude/settings.json', '/repo', 'deny'],
    ['dev', '.agents/memory/dev/../../../.env', '/repo', 'deny'],
    ['planner', '.agents/memory/planner/../dev/x.md', '/repo', 'deny'],
    // Resolved inside scope: judged on the resolved path.
    ['dev', 'src/a/../b.ts', '/repo', 'allow'],
    ['dev', 'docs/../src/x.ts', '/repo', 'allow'],
    ['docs-writer', 'src/../docs/x.md', '/repo', 'allow'],
    ['docs-writer', 'docs/../src/x.ts', '/repo', 'deny'],
    ['planner', 'docs/../plans/x.md', '', 'allow'],
    ['advisor', '.agents/memory/advisor/a/../b.md', '/repo', 'allow'],
    ['dev', 'src//a///b.ts', '/repo', 'allow'],
    ['dev', './src/a.ts', '/repo', 'allow'],
    ['dev', 'src\\a\\..\\b.ts', '/repo', 'allow'],
    ['dev', 'src/a\\..\\../.env', '/repo', 'deny'],
    // Outside the project root.
    ['dev', '../x.ts', '/repo', 'deny'],
    ['dev', '../repo/src/x.ts', '/repo', 'deny'],
    ['dev', 'src/../../x.ts', '/repo', 'deny'],
    ['dev', 'src/../../../../../x.ts', '/repo', 'deny'],
    ['dev', '/repo/../etc/passwd', '/repo', 'deny'],
    ['dev', '/repo/src/../../etc/passwd', '/repo', 'deny'],
    ['dev', '/other/src/x.ts', '/repo', 'deny'],
    ['dev', '/repo2/src/x.ts', '/repo', 'deny'],
    ['dev', '/repo', '/repo', 'deny'],
    ['dev', 'D:/proj/src/x.ts', 'C:/proj', 'deny'],
    ['dev', 'C:src/app.ts', 'C:/proj', 'deny'],
    ['dev', 'C:src/app.ts', '', 'deny'],
    ['dev', '//server/share/src/x.ts', '/repo', 'deny'],
    ['dev', '\\\\server\\share\\src\\x.ts', 'C:\\proj', 'deny'],
    ['dev', '\\\\?\\C:\\proj\\src\\x.ts', 'C:\\proj', 'deny'],
    ['dev', 'C:\\proj\\..\\other\\src\\x.ts', 'C:\\proj', 'deny'],
    // cwd forms.
    ['dev', '/repo/src/x.ts', '/repo/', 'allow'],
    ['dev', '/repo/src/x.ts', '/repo//', 'allow'],
    ['dev', '/repo/src/x.ts', '/repo/sub/..', 'allow'],
    ['dev', 'C:\\proj\\src\\x.ts', 'C:\\proj\\', 'allow'],
    ['dev', 'c:/proj/src/x.ts', 'C:\\proj\\sub\\..', 'allow'],
    ['dev', '/src/x.ts', '/', 'allow'],
    ['dev', 'src/x.ts', '', 'allow'],
    ['dev', '/repo/src/x.ts', '', 'deny'],
    ['dev', 'C:/proj/src/x.ts', '', 'deny'],
    // Ordinary names that merely contain dots.
    ['dev', '..foo/x.ts', '/repo', 'deny'], // not a scope, but not a traversal
    ['dev', 'src/..foo.ts', '/repo', 'allow'],
    ['dev', 'src/a..b.ts', '/repo', 'allow'],
    ['dev', 'src/..foo/x.ts', '/repo', 'allow'],
    ['dev', 'src/.env', '/repo', 'allow'],
    ['dev', '.github/workflows/ci.yml', '/repo', 'allow'],
    // NTFS forms.
    ['dev', 'src/x.ts:stream', '/repo', 'deny'],
    ['dev', 'src/x.ts::$DATA', '/repo', 'deny'],
    ['dev', 'src/.. /x', '/repo', 'deny'],
    ['dev', 'src/..../x', '/repo', 'deny'],
    ['dev', 'src/x.ts.', '/repo', 'deny'],
    ['dev', 'src/x.ts ', '/repo', 'deny'],
    ['dev', 'C:\\proj\\src\\x.ts:s', 'C:\\proj', 'deny'],
    ['advisor', '.agents/memory/advisor/x.md:s', '/repo', 'deny'],
    // Bad segment followed by `..` (must be judged on the raw segments).
    ['dev', 'src/.. /../.claude/settings.json', '/repo', 'deny'],
    ['dev', 'src/a:b/../x.ts', '/repo', 'deny'],
    ['dev', 'src/a /../x.ts', '/repo', 'deny'],
    ['dev', 'src/...\\..\\.beaver/x', '/repo', 'deny'],
    ['dev', './package.json/.. /../src/..', '/repo', 'deny'],
    ['dev', '...\\../src/x', '/repo', 'deny'],
    ['advisor', '.agents/memory/advisor/.. /../x', '/repo', 'deny'],
    ['dev', 'src/../src/x.ts', '/repo', 'allow'],
    ['dev', './src/x.ts', '/repo', 'allow'],
    // Memory branch: own vs other agents, and regression rows.
    ['dev', '.agents/memory/dev/x.md', '/repo', 'allow'],
    ['dev', '.agents/memory/planner/x.md', '/repo', 'deny'],
    ['scout', '.agents/memory/scout/x.md', '/repo', 'allow'],
    ['scout', '.agents/memory/advisor/x.md', '/repo', 'deny'],
    ['dev', '.agents/memory/dev', '/repo', 'deny'],
    ['dev', 'src', '/repo', 'deny'],
    ['dev', 'package.json', '/repo', 'allow'],
    ['dev', 'package.json.bak', '/repo', 'allow'], // file entries keep prefix matching
    ['dev', '.claude/settings.json', '/repo', 'deny'],
    ['dev', '.env', '/repo', 'deny'],
    ['docs-writer', 'src/x.ts', '/repo', 'deny'],
    ['planner', 'docs/x.md', '/repo', 'deny'],
    ['advisor', 'src/x.ts', '/repo', 'deny'],
    ['scout', 'docs/x.md', '/repo', 'deny'],
  ];

  it.each(rows)('%s %j (cwd %j) -> %s', (agent, path, cwd, expected) => {
    expect(checkWritePermission(agent, path, cwd).decision).toBe(expected);
  });

  it('every known agent denies paths that leave the project root', () => {
    for (const agent of ALL) {
      for (const p of ['../x', 'a/../../x', 'C:x', '//h/s/x', '/other/x']) {
        expect(checkWritePermission(agent, p, '/repo').decision, `${agent} ${p}`).toBe('deny');
      }
    }
  });

  it('keeps the original path in the reason', () => {
    const p = 'src/../.env';
    for (const agent of ['dev', 'advisor']) {
      expect(checkWritePermission(agent, p, '/repo').reason).toContain(p);
    }
    expect(checkWritePermission('dev', '../x', '/repo').reason).toContain('../x');
  });

  it('pass results are unchanged for unknown agent or missing path', () => {
    expect(checkWritePermission('nobody', '../x', '/repo').decision).toBe('pass');
    expect(checkWritePermission('dev', '', '/repo').decision).toBe('pass');
  });
});
