import { pathToFileURL } from 'url';
import { beforeAll, describe, expect, it } from 'vitest';
import { prepareGuardDir } from './helpers/prepare-guard-dir';

// Runs the deny/allow command matrix in-process against the REAL
// kit-assets/scripts/command-guard-core.mjs (plan 0022, phase 01). Commands below are
// data only: nothing here executes them. Each matrix loops inside ONE `it` and collects
// every mismatch before asserting, so a failure lists all bad rows, not just the first.
// Accident prevention, not a security boundary: the guard has documented known misses.

type Dialect = 'bash' | 'powershell';
type Result = { decision: 'allow' | 'deny'; rule?: string; reason?: string };

let checkCommand: (command: string, dialect: Dialect) => Result;
let GUARDED_GIT: string[];
let SECRET_GLOBS: string[];
let SECRET_HOME_DIRS: string[];

beforeAll(async () => {
  const dir = prepareGuardDir();
  const mod = (await import(pathToFileURL(dir.commandGuardCore).href)) as {
    checkCommand: typeof checkCommand;
    GUARDED_GIT: string[];
    SECRET_GLOBS: string[];
    SECRET_HOME_DIRS: string[];
  };
  ({ checkCommand, GUARDED_GIT, SECRET_GLOBS, SECRET_HOME_DIRS } = mod);
});

function mismatches(rows: string[], dialect: Dialect, expected: 'allow' | 'deny'): string[] {
  const bad: string[] = [];
  for (const row of rows) {
    const r = checkCommand(row, dialect);
    if (r.decision !== expected) bad.push(`[${dialect}] expected ${expected}, got ${r.decision}: ${JSON.stringify(row)}`);
  }
  return bad;
}

const bashGitDeny = [
  '((x = 1 << 2))\ngit push',
  'echo $((1 << 2))\ngit push',
  'echo ${x:-$(git push)}',
  'echo "${x:-$(git push)}"',
  'echo ${x:-${y:-$(git push)}}',
  'echo ${x:-"}"$(git push)}',
  'cmd //c git push',
  'powershell "git push"',
  'pwsh "git push"',
  'pwsh -NoProfile -ExecutionPolicy Bypass "git push"',
  ...['push', 'commit', 'merge', 'rebase', 'tag', 'branch -D', 'branch -d', 'reset --hard', 'clean'].map((e) => `git ${e}`),
  'git -C "a b" push',
  'git -c k=v commit -m x',
  'git --git-dir=x push',
  'git --git-dir x push',
  'git --work-tree x merge y',
  'git --namespace n tag v1',
  'git --config-env=a=B rebase x',
  'git --attr-source x clean -f',
  'git --no-pager push',
  'A=1 B=2 git push',
  'cd x && git push',
  'true; git tag v1',
  'a | git push',
  'a |& git push',
  'a || git push',
  'echo x\ngit push',
  'git.exe push',
  '"git" push',
  '/usr/bin/git push',
  'timeout -k 1 5 git push',
  'nice -n 5 git push',
  'sudo -u bob git push',
  'xargs -n 1 git push',
  'env A=1 git push',
  'bash -lc "git push"',
  'sh -c \'git push\'',
  'eval "git push"',
  'powershell -Command "git push"',
  'cmd /c git push',
  'echo $(git push)',
  'echo "`git push`"',
  'echo "$(git push)"',
  'cat <(git push)',
  '(git push)',
  'if true; then git push; fi',
  'git branch --delete x',
  'git branch -fd x',
  'git branch -rd x',
  'git branch -Dr x',
  'git branch x -D',
  'git reset HEAD~1 --hard',
  'git push 2>&1',
  'git push &> /dev/null',
  'git tag -l',
  'git clean -n',
  'git push --help',
  'git merge --abort',
  'git\\\n push',
  'cat <<EOF\n$(git push)\nEOF',
  "$'git' push",
  // $(..) bodies are parsed by the same scanner: heredoc text and comments inside are data.
  'gh pr create --body "$(cat <<\'EOF\'\nDon\'t\nEOF\n)" && git push',
  'gh pr create --body "$(cat <<\'EOF\'\nsay "hi\nEOF\n)" ; git push',
  'echo "$(cat <<\'EOF\'\nit\'s\nEOF\n)"\ngit push',
  'echo $(echo x # it\'s\n) && git push',
];

const bashGitAllow = [
  'echo $((1 << 2))\ngit status',
  '((x = 1 << 2))\ngit status',
  'echo ${x:-$(git status)}',
  'powershell -File a.ps1 "git push"',
  'pwsh -NoProfile -File a.ps1 "git push"',
  'echo "git push"',
  "echo 'a && git push'",
  "echo '$(git push)'",
  'rg "git push" src',
  "grep -rn 'git commit' .",
  'printf \'%s\' "git push"',
  "cat <<'EOF'\ngit push\ngit commit -m x\nEOF",
  'cat <<EOF\ngit push\nEOF',
  'git log --grep=push',
  'git log -- commit',
  'git stash push',
  'git config alias.p push',
  'git help push',
  'git show HEAD:a.md',
  'git -C x status',
  'git merge-base a b',
  'git commit-tree x',
  'git branch -a',
  'git branch --show-current',
  'git reset --soft HEAD~1',
  'git pull',
  'git cherry-pick x',
  'git revert x',
  'npm run push',
  'ls # git push',
  'command -v git',
  'gh pr view',
  'git',
  'git --version',
  'gh pr create --body "$(cat <<\'EOF\'\nDon\'t (x\nEOF\n)" && git status',
  'echo "$(cat <<\'EOF\'\na ) b\ngit push\nEOF\n)" && git status',
  'echo "$(cat <<\'EOF\'\nit\'s\ngit push\nEOF\n)" > notes.md',
];

const psGitDeny = [
  'cmd //c git push',
  'powershell "git push"',
  'pwsh "git push"',
  ...['push', 'commit', 'merge', 'rebase', 'tag', 'branch -D', 'branch -d', 'reset --hard', 'clean'].map((e) => `git ${e}`),
  '& git push',
  String.raw`& "C:\Program Files\Git\cmd\git.exe" push`,
  'GIT.EXE push',
  "git -C 'a b' push",
  '$x = git push',
  'if ($?) { git push }',
  'a; git commit -m "x"',
  '"$(git push)"',
  'iex "git push"',
  'Invoke-Expression "git push"',
  'pwsh -c "git push"',
  "bash -c 'git push'",
  'git `\npush',
  'echo ok && git push',
  'git branch --delete x',
  'git reset HEAD~1 --hard',
  '. git push',
  '"$(Get-Date # it\'s\n)"; git push',
  "<# don't #>\ngit push",
  'Get-Date <# x #> ; git push',
];

const psGitAllow = [
  'powershell -File a.ps1 "git push"',
  'Write-Output "git push"',
  "Write-Output 'git push'",
  "Write-Output @'\ngit push\n'@",
  'Write-Output @"\ngit push\n"@',
  '$x = @"\ngit commit\n"@',
  'git log --grep=push',
  'Select-String "git push" a.md',
  'git stash push',
  'git show x',
  '# git push',
  'git merge-base a b',
  '<#\ngit push\n#>\nGet-Date',
  'Get-Date <# git push #>',
];

const bashSecretDeny = [
  'cat -A .env',
  'cat -e .env',
  'hexdump -C server.key',
  'less -m .env',
  'diff -B .env x',
  'sort -m .env x',
  'jq -C . credentials.json',
  'cut -f 2 -d = .env',
  'sort -f .env',
  'uniq -f 1 .env',
  'grep -A 3 KEY .env',
  'grep -f pats.txt .env',
  'jq -f f.jq secrets.json',
  'jq --arg a b . secrets.json',
  'rg -t ts KEY .env',
  'grep -ie KEY .env',
  'grep -ffile .env',
  'grep --file=pats .env',
  'jq --slurpfile a secrets.json .',
  'rg --type ts KEY .env',
  'cat .env',
  'cat ./a/.env.local',
  'head -5 .env.production.local',
  'grep KEY .env.production',
  'grep -f .env x',
  'sed -n 1p .env.staging',
  'tail "x.pem"',
  'base64 a.key',
  'cat ~/.ssh/id_rsa',
  'cat $HOME/.aws/credentials',
  'cat ${HOME}/.ssh/x',
  'cat /home/u/.ssh/x',
  'cat /Users/u/.ssh/x',
  'cat /c/Users/u/.aws/x',
  'cat C:/Users/u/.ssh/x',
  'cat /root/.ssh/x',
  'jq . credentials.json',
  'cat secrets.yml',
  'cat secrets.yaml',
  'cat secrets.json',
  'cat < .env',
  'wc -l < .env',
  'cat .env*',
  'cat .ENV',
  'ls && cat .env',
  'rg KEY .env',
  'awk "{print}" .env',
  'diff .env.example .env',
  'cat -n .env',
  'cat $(echo a) .env',
];

const bashSecretAllow = [
  'rg -t ts "\\.env" src',
  'rg --type ts .env src',
  'rg -T md .env src',
  'jq --arg n v .key f.json',
  'jq --argjson n 1 .key f.json',
  'grep -C2 .env README.md',
  "awk -v k=.key '{print}' a.txt",
  "rg foo -g '*.pem'",
  'head -n 5 README.md',
  'cut -f 2 -d = README.md',
  'cat .env.example',
  'cat .env.development',
  'cat .env.test',
  'cat .env.ex*',
  'cat src/credentials.ts',
  'cat docs/secrets.md',
  'cat src/key.ts',
  'grep ".env" README.md',
  'grep -e .env README.md',
  'grep -A 3 .env README.md',
  'rg "\\.pem" src',
  'cp .env.example .env',
  'ls -la .env',
  'test -f .env',
  'node --env-file=.env x.js',
  'echo .env',
  'echo A=1 > .env',
  'cat .aws/README.md',
  'source .env',
  'rm .env',
  'cat README.md',
  // Filter options take a glob, not a file to read.
  "rg foo -g '*.pem'",
  'rg foo -g "!*.key" src',
  "rg --glob '!.env' KEY",
  "rg foo --iglob '*.pem'",
  "grep -r foo --include '*.key' .",
  'grep -rn x --exclude .env .',
  'grep -r x --exclude-dir .env .',
  'grep -r x --include-dir .env .',
];

const psSecretDeny = [
  'Get-Content .env',
  String.raw`gc .\a\.env.local`,
  'type .env',
  'Get-Content -Path .env',
  'Get-Content -Raw -LiteralPath "x.pem"',
  'Select-String KEY .env',
  'sls -Pattern KEY -Path .env',
  String.raw`cat $env:USERPROFILE\.ssh\id_rsa`,
  String.raw`gc C:\Users\u\.aws\credentials`,
  '(Get-Content .env)',
  'Get-Content ~/.ssh/id_rsa',
  'Get-Content .env,README.md',
  'Get-Content README.md, .env',
  'Get-Content -Path:.env',
  'Get-Content -LiteralPath:.env',
  'gc env:*',
  String.raw`Get-Content env:\*`,
];

const psSecretAllow = [
  'Get-Content .env.example',
  String.raw`gc src\credentials.ts`,
  'Select-String ".env" README.md',
  'sls -Pattern .env -Path README.md',
  'Test-Path .env',
  'Copy-Item .env.example .env',
  'Write-Output "Get-Content .env"',
  'Get-Content .env.example,README.md',
  'gc env:PATH',
];

const bashEnvDeny = ['env', 'env -0', 'env A=1', 'env | sort', 'printenv', 'printenv -0', 'echo x; env'];
const psEnvDeny = [
  'gci env:',
  String.raw`Get-ChildItem Env:\ `,
  'dir env:',
  'ls -Path env:*',
  'Get-Item env:*',
  'gci -LiteralPath env:/',
  '[Environment]::GetEnvironmentVariables()',
  '[System.Environment]::GetEnvironmentVariables()',
  '$e = [Environment]::GetEnvironmentVariables()',
  'Get-ChildItem -Path:env:',
];
const bashEnvAllow = [
  'env A=1 npm test',
  'printenv PATH',
  'echo $PATH',
  'echo env',
  'npm run env',
  'env -u A npm test',
  'env --help',
  'env --version',
];
const psEnvAllow = [
  '$env:PATH',
  'gci env:PATH',
  '$env:A = "1"',
  'Write-Output "gci env:"',
  'Write-Output "[Environment]::GetEnvironmentVariables()"',
];

describe('command-guard-core checkCommand', () => {
  it('1: bash git deny', () => {
    expect(GUARDED_GIT).toEqual(['push', 'commit', 'merge', 'rebase', 'tag', 'branch -D', 'branch -d', 'reset --hard', 'clean']);
    expect(mismatches(bashGitDeny, 'bash', 'deny')).toEqual([]);
    // The list drives the logic: every entry, plain, denies with rule 'git'.
    for (const entry of GUARDED_GIT) expect(checkCommand(`git ${entry}`, 'bash').rule).toBe('git');
  });

  it('2: bash git allow', () => {
    expect(mismatches(bashGitAllow, 'bash', 'allow')).toEqual([]);
  });

  it('3: PowerShell git deny', () => {
    expect(mismatches(psGitDeny, 'powershell', 'deny')).toEqual([]);
  });

  it('4: PowerShell git allow', () => {
    expect(mismatches(psGitAllow, 'powershell', 'allow')).toEqual([]);
  });

  it('5: bash secret deny', () => {
    expect(SECRET_GLOBS).toEqual([
      '.env',
      '.env.local',
      '.env.*.local',
      '.env.production',
      '.env.staging',
      '*.pem',
      '*.key',
      'credentials.json',
      'secrets.json',
      'secrets.yml',
      'secrets.yaml',
    ]);
    expect(SECRET_HOME_DIRS).toEqual(['.ssh', '.aws']);
    expect(mismatches(bashSecretDeny, 'bash', 'deny')).toEqual([]);
    // The lists drive the logic: a name made from every glob, and every home dir, is denied.
    const fromData = [
      ...SECRET_GLOBS.map((g) => `cat dir/${g.replace(/\*/g, 'x')}`),
      ...SECRET_HOME_DIRS.map((d) => `cat ~/${d}/f`),
    ];
    expect(mismatches(fromData, 'bash', 'deny')).toEqual([]);
  });

  it('6: bash secret allow', () => {
    expect(mismatches(bashSecretAllow, 'bash', 'allow')).toEqual([]);
  });

  it('7: PowerShell secret deny', () => {
    expect(mismatches(psSecretDeny, 'powershell', 'deny')).toEqual([]);
  });

  it('8: PowerShell secret allow', () => {
    expect(mismatches(psSecretAllow, 'powershell', 'allow')).toEqual([]);
  });

  it('9: env dump deny (both dialects)', () => {
    expect([
      ...mismatches(bashEnvDeny, 'bash', 'deny'),
      ...mismatches(bashEnvDeny, 'powershell', 'deny'),
      ...mismatches(psEnvDeny, 'powershell', 'deny'),
    ]).toEqual([]);
  });

  it('10: env dump allow (both dialects)', () => {
    expect([...mismatches(bashEnvAllow, 'bash', 'allow'), ...mismatches(psEnvAllow, 'powershell', 'allow')]).toEqual([]);
  });

  it('11: network commands are allowed (native ask handles them)', () => {
    const net = ['curl https://x', 'wget x', 'Invoke-WebRequest x', 'irm x'];
    expect([...mismatches(net, 'bash', 'allow'), ...mismatches(net, 'powershell', 'allow')]).toEqual([]);
  });

  it('12: odd input never throws; depth limit denies', () => {
    const odd = ['', ' ', '\n', "git 'push", 'git "push', 'echo $(git', 'echo `git', 'cat <<EOF\ngit push', '$(', '"', "'", '<(', '${', "@'\nx", '\\', '`', ')))', 'cat <<', '>', '2>&', 'a=', '$x ='];
    for (const dialect of ['bash', 'powershell'] as const) {
      for (const c of odd) {
        let r: Result | undefined;
        expect(() => {
          r = checkCommand(c, dialect);
        }, c).not.toThrow();
        expect(['allow', 'deny']).toContain(r?.decision);
      }
    }
    expect(() => checkCommand(undefined as unknown as string, 'bash')).not.toThrow();
    expect(checkCommand(undefined as unknown as string, 'bash').decision).toBe('deny');

    let deep = 'git status';
    for (let i = 0; i < 7; i++) deep = `echo $(${deep})`;
    expect(checkCommand(deep, 'bash').decision).toBe('allow');
    for (let i = 0; i < 4; i++) deep = `echo $(${deep})`;
    expect(checkCommand(deep, 'bash').rule).toBe('depth');
    expect(checkCommand(deep, 'powershell').rule).toBe('depth');
  });

  it('13: every 100 KB command finishes under 300 ms', () => {
    const big = [
      `bash -${'c'.repeat(100_000)}!`,
      `${'time '.repeat(20_000)}git status`,
      `${'env A=1 '.repeat(12_000)}true`,
      `${'! '.repeat(50_000)}true`,
      `Get-Content ${'a,'.repeat(50_000)}b`,
      `echo "$(${'echo $('.repeat(5)}x)"${'\n'.repeat(50_000)}`,
      `echo ${'a'.repeat(100_000)}`,
      `${'echo a && '.repeat(10_000)}true`,
      '$('.repeat(50_000),
      "'".repeat(100_000),
      '"'.repeat(100_000),
      '('.repeat(100_000),
      `cat .env${'*'.repeat(100_000)}`,
      `cat ${'x*'.repeat(50_000)}.pem`,
      `grep ${'-A 1 '.repeat(20_000)} x`,
      `echo ${'`'.repeat(100_000)}`,
      `echo ${'${a:-'.repeat(20_000)}x`,
      `echo ${'${a:-$(echo '.repeat(10_000)}x`,
      `echo ${'${a:-"'.repeat(20_000)}x`,
      '(('.repeat(50_000),
      `echo ${'$(('.repeat(30_000)}`,
      `${'((x = 1 << 2))\n'.repeat(5_000)}git status`,
      `${'echo $((1 << 2)) <<E\n'.repeat(4_000)}git status`,
      `powershell ${'-NoProfile '.repeat(10_000)}"git status"`,
    ];
    const slow: string[] = [];
    for (const c of big) {
      for (const dialect of ['bash', 'powershell'] as const) {
        const start = performance.now();
        checkCommand(c, dialect);
        const ms = performance.now() - start;
        if (ms >= 300) slow.push(`[${dialect}] ${Math.round(ms)} ms: ${JSON.stringify(c.slice(0, 30))}`);
      }
    }
    expect(slow).toEqual([]);
  });
});
