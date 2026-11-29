import { spawnSync } from 'child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { dirname, join } from 'path';
import { pathToFileURL } from 'url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildKitFileMap } from '@src/scaffold/shared/kit-setup';
import { beaverParams } from './helpers/beaver-params';
import { prepareGuardDir } from './helpers/prepare-guard-dir';

// Keeps layer 1 (native rules in the RENDERED .claude/settings.json) and layer 2
// (command-guard-core.mjs lists) in sync (plan 0022, phase 02). Commands are data
// only: nothing here executes them. Accident prevention, not a security boundary.

type Dialect = 'bash' | 'powershell';
type Result = { decision: 'allow' | 'deny' };

let checkCommand: (command: string, dialect: Dialect) => Result;
let GUARDED_GIT: string[];
let SECRET_GLOBS: string[];
let SECRET_HOME_DIRS: string[];

interface HookEntry {
  matcher?: string;
  hooks: Record<string, unknown>[];
}
interface Settings {
  permissions: { deny: string[]; ask: string[]; allow: string[] };
  hooks: { UserPromptSubmit: HookEntry[]; PreToolUse: HookEntry[] };
  sandbox: unknown;
}
let settings: Settings;
let renderedFiles: { relativePath: string; content: string }[];
const tempDirs: string[] = [];

afterAll(() => {
  // The imported core stays loaded in memory; only the files are removed.
  for (const d of tempDirs) rmSync(d, { recursive: true, force: true });
});

beforeAll(async () => {
  const dir = prepareGuardDir();
  tempDirs.push(dir.root);
  const mod = (await import(pathToFileURL(dir.commandGuardCore).href)) as {
    checkCommand: typeof checkCommand;
    GUARDED_GIT: string[];
    SECRET_GLOBS: string[];
    SECRET_HOME_DIRS: string[];
  };
  ({ checkCommand, GUARDED_GIT, SECRET_GLOBS, SECRET_HOME_DIRS } = mod);

  renderedFiles = buildKitFileMap(beaverParams);
  const rendered = renderedFiles.find((f) => f.relativePath === '.claude/settings.json');
  if (!rendered) throw new Error('rendered .claude/settings.json not found');
  settings = JSON.parse(rendered.content) as Settings;
});

// "Tool(inner)" rules of one tool, inner text only.
const inner = (rules: string[], tool: string): string[] =>
  rules.filter((r) => r.startsWith(`${tool}(`) && r.endsWith(')')).map((r) => r.slice(tool.length + 1, -1));

const sameSet = (a: string[], b: string[]): void => {
  expect([...new Set(a)].sort()).toEqual([...new Set(b)].sort());
  expect(a.length).toBe(new Set(a).size);
};

describe('native rules stay in sync with command-guard-core', () => {
  it('Bash(git X*) set, PowerShell(git X*) set and GUARDED_GIT are equal, and the core denies each in both dialects', () => {
    const strip = (rules: string[], tool: string) => inner(rules, tool).filter((r) => r.startsWith('git ')).map((r) => r.slice(4, -1));
    const bash = strip(settings.permissions.deny, 'Bash');
    const ps = strip(settings.permissions.deny, 'PowerShell');
    sameSet(bash, GUARDED_GIT);
    sameSet(ps, GUARDED_GIT);
    const bad: string[] = [];
    for (const e of GUARDED_GIT) {
      for (const d of ['bash', 'powershell'] as Dialect[]) {
        if (checkCommand(`git ${e}`, d).decision !== 'deny') bad.push(`[${d}] git ${e}`);
      }
    }
    expect(bad).toEqual([]);
    expect(settings.permissions.deny.length).toBe(31);
  });

  it('Read(...) rules equal SECRET_GLOBS + SECRET_HOME_DIRS', () => {
    const expected = [...SECRET_GLOBS.map((g) => `**/${g}`), ...SECRET_HOME_DIRS.map((d) => `~/${d}/**`)];
    sameSet(inner(settings.permissions.deny, 'Read'), expected);
  });

  it('ask list is exact', () => {
    sameSet(settings.permissions.ask, [
      'Bash(curl*)',
      'Bash(wget*)',
      'Bash(Invoke-WebRequest*)',
      'PowerShell(curl*)',
      'PowerShell(wget*)',
      'PowerShell(Invoke-WebRequest*)',
      'PowerShell(Invoke-RestMethod*)',
      'PowerShell(iwr*)',
      'PowerShell(irm*)',
    ]);
  });

  it('sandbox block is unchanged', () => {
    expect(settings.sandbox).toEqual({
      filesystem: {
        denyRead: ['**/.env', '**/.env.*', '**/*.pem', '**/*.key', '**/credentials*', '**/secrets*', '~/.ssh/**', '~/.aws/**'],
      },
      credentials: {
        files: [
          { path: '~/.aws/credentials', mode: 'deny' },
          { path: '~/.ssh', mode: 'deny' },
        ],
        envVars: [
          { name: 'AWS_ACCESS_KEY_ID', mode: 'deny' },
          { name: 'AWS_SECRET_ACCESS_KEY', mode: 'deny' },
          { name: 'AWS_SESSION_TOKEN', mode: 'deny' },
          { name: 'GITHUB_TOKEN', mode: 'deny' },
          { name: 'NPM_TOKEN', mode: 'deny' },
        ],
      },
    });
  });

  it('PreToolUse command-guard entry is exact (exec form, no shell)', () => {
    expect(settings.hooks.PreToolUse).toHaveLength(2);
    expect(settings.hooks.PreToolUse[1]).toEqual({
      matcher: 'Bash|PowerShell',
      hooks: [
        {
          type: 'command',
          command: 'node',
          args: ['${CLAUDE_PROJECT_DIR}/.claude/scripts/command-guard.mjs'],
          timeout: 10,
          onFailure: 'block',
        },
      ],
    });
  });

  it('the pre-existing hook entries are unchanged', () => {
    expect(settings.hooks.UserPromptSubmit).toEqual([
      {
        hooks: [{ type: 'command', command: 'bash "$CLAUDE_PROJECT_DIR/.beaver/scripts/docs-first-reminder.sh"' }],
      },
    ]);
    expect(settings.hooks.PreToolUse[0]).toEqual({
      matcher: 'Write|Edit|MultiEdit',
      hooks: [{ type: 'command', command: 'node "$CLAUDE_PROJECT_DIR/.claude/scripts/agent-guard.mjs"' }],
    });
  });

  it('the registered command+args, run from a root with a space and another cwd, denies git and allows benign', () => {
    const root = mkdtempSync(join(tmpdir(), 'beaver cg '));
    const elsewhere = mkdtempSync(join(tmpdir(), 'beaver-cwd-'));
    tempDirs.push(root, elsewhere);
    expect(root).toContain(' ');

    // Write the rendered guard files (baseDir '.beaver') into the temp root.
    for (const rel of ['.claude/scripts/command-guard.mjs', '.beaver/scripts/command-guard-core.mjs', '.beaver/scripts/audit-log.mjs']) {
      const f = renderedFiles.find((x) => x.relativePath === rel);
      if (!f) throw new Error(`rendered ${rel} not found`);
      mkdirSync(dirname(join(root, rel)), { recursive: true });
      writeFileSync(join(root, rel), f.content);
    }

    const hook = settings.hooks.PreToolUse[1].hooks[0] as { command: string; args: string[] };
    const args = hook.args.map((a) => a.replace('${CLAUDE_PROJECT_DIR}', root));
    const run = (command: string) =>
      spawnSync(hook.command, args, {
        input: JSON.stringify({ tool_name: 'Bash', tool_input: { command } }),
        cwd: elsewhere,
        encoding: 'utf-8',
      });
    expect(elsewhere).not.toBe(root);

    const denied = run('git push origin main');
    expect(denied.error).toBeUndefined();
    expect(denied.status).toBe(0);
    expect(JSON.parse(denied.stdout).hookSpecificOutput.permissionDecision).toBe('deny');

    const benign = run('git status');
    expect(benign.error).toBeUndefined();
    expect(benign.status).toBe(0);
    expect(benign.stdout).toBe('');
  });

  it('non-secret names match no Read rule and pass the core', () => {
    // Only `**/<basename glob>` rules apply to these bare names.
    const globToRegex = (g: string) =>
      new RegExp('^' + g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$', 'i');
    const basenameGlobs = inner(settings.permissions.deny, 'Read')
      .filter((r) => r.startsWith('**/'))
      .map((r) => r.slice(3));
    const bad: string[] = [];
    for (const name of ['.env.example', '.env.development', '.env.test', 'src/credentials.ts']) {
      const base = name.split('/').pop() as string;
      if (basenameGlobs.some((g) => globToRegex(g).test(base))) bad.push(`rule matches ${name}`);
      for (const d of ['bash', 'powershell'] as Dialect[]) {
        if (checkCommand(`cat ${name}`, d).decision !== 'allow') bad.push(`[${d}] core denies cat ${name}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
