import { pathToFileURL } from 'url';
import { beforeAll, describe, expect, it } from 'vitest';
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

interface Settings {
  permissions: { deny: string[]; ask: string[]; allow: string[] };
  sandbox: unknown;
}
let settings: Settings;

beforeAll(async () => {
  const dir = prepareGuardDir();
  const mod = (await import(pathToFileURL(dir.commandGuardCore).href)) as {
    checkCommand: typeof checkCommand;
    GUARDED_GIT: string[];
    SECRET_GLOBS: string[];
    SECRET_HOME_DIRS: string[];
  };
  ({ checkCommand, GUARDED_GIT, SECRET_GLOBS, SECRET_HOME_DIRS } = mod);

  const rendered = buildKitFileMap(beaverParams).find((f) => f.relativePath === '.claude/settings.json');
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
