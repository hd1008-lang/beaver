---
phase: 01
title: Guard core, adapter and executable tests (not wired)
status: done
depends_on: []
---

**Owner:** `dev`.

## Goal

Both guard assets exist and are fully tested, but nothing emits or registers them, so no session is affected.

## Steps

- [x] Read 00-overview D1-D6 and the old guard via `git show` (command in 00-overview). Report any old pattern that D2-D4 drop.
- [x] Create `kit-assets/scripts/command-guard-core.mjs` (D1-D5). Plain JS, no imports, no tokens; header comment states
  "accident prevention, not a boundary" and the known misses.
- [x] Create `kit-assets/.claude/scripts/command-guard.mjs` (D6), importing core and audit-log dynamically from `../../{{scriptsDir}}/`.
- [x] Extend `test/helpers/prepare-guard-dir.ts` (return `commandGuardCore`, `commandGuard`) and
  `test/helpers/run-hook.ts` (optional raw stdin string; also return stderr). Existing callers unchanged.
- [x] Create `test/command-guard-core.test.ts`, 13 `it`s (matrix below).
- [x] Create `test/command-guard.test.ts`, 12 `it`s (list below).
- [x] Measure: median of 20 adapter spawns (throwaway script in the scratchpad), record ms and node version in Notes.

### Core tests (13)

1 bash git deny, 2 bash git allow, 3 PowerShell git deny, 4 PowerShell git allow, 5 bash secret deny, 6 bash secret allow,
7 PowerShell secret deny, 8 PowerShell secret allow, 9 env dump deny (both), 10 env dump allow (both), 11 network commands
allowed (both), 12 odd input never throws (empty, unterminated quote/heredoc/`$(`), depth limit denies, 13 a 100 KB command finishes under 1 s.

Minimum rows:

| Group | Deny | Allow |
|---|---|---|
| bash git | every `GUARDED_GIT` entry plain; `git -C "a b" push`; `git -c k=v commit -m x`; `git --git-dir=x push`; `git --work-tree x merge y`; `A=1 B=2 git push`; `cd x && git push`; `true; git tag v1`; `a \| git push`; newline-separated; `git.exe push`; `"git" push`; `/usr/bin/git push`; `timeout -k 1 5 git push`; `nice -n 5 git push`; `sudo -u bob git push`; `xargs -n 1 git push`; `env A=1 git push`; `bash -lc "git push"`; `eval "git push"`; `powershell -Command "git push"`; `cmd /c git push`; `echo $(git push)`; backtick form in double quotes; `(git push)`; `if true; then git push; fi`; `git branch --delete x`; `git branch -fd x`; `git branch x -D`; `git reset HEAD~1 --hard`; `git push 2>&1`; `git tag -l`; `git clean -n`; `git push --help` | `echo "git push"`; `echo 'a && git push'`; `echo '$(git push)'`; `rg "git push" src`; `grep -rn 'git commit' .`; `printf '%s' "git push"`; quoted heredoc with git push lines; `git log --grep=push`; `git log -- commit`; `git stash push`; `git config alias.p push`; `git help push`; `git show HEAD:a.md`; `git -C x status`; `git merge-base a b`; `git branch -a`; `git branch --show-current`; `git reset --soft HEAD~1`; `npm run push`; `ls # git push`; `command -v git`; `gh pr view` |
| PowerShell git | plain list; `& git push`; `& "C:\Program Files\Git\cmd\git.exe" push`; `GIT.EXE push`; `git -C 'a b' push`; `$x = git push`; `if ($?) { git push }`; `a; git commit -m "x"`; `"$(git push)"`; `iex "git push"`; `pwsh -c "git push"`; `bash -c 'git push'`; backtick-continued line | `Write-Output "git push"`; single- and double-quoted here-string with git push; `git log --grep=push`; `Select-String "git push" a.md`; `git stash push`; `git show x`; `# git push` |
| bash secret | `cat .env`; `cat ./a/.env.local`; `head -5 .env.production.local`; `grep KEY .env.production`; `grep -f .env x`; `sed -n 1p .env.staging`; `tail "x.pem"`; `base64 a.key`; `cat ~/.ssh/id_rsa`; `cat $HOME/.aws/credentials`; `cat /home/u/.ssh/x`; `jq . credentials.json`; `cat secrets.yml`; `cat < .env`; `wc -l < .env`; `cat .env*`; `cat .ENV`; `ls && cat .env` | `cat .env.example`; `cat .env.development`; `cat .env.test`; `cat .env.ex*`; `cat src/credentials.ts`; `cat docs/secrets.md`; `cat src/key.ts`; `grep ".env" README.md`; `grep -e .env README.md`; `grep -A 3 .env README.md`; `rg "\.pem" src`; `cp .env.example .env`; `ls -la .env`; `test -f .env`; `node --env-file=.env x.js`; `echo .env`; `echo A=1 > .env`; `cat .aws/README.md` |
| PowerShell secret | `Get-Content .env`; `gc .\a\.env.local`; `type .env`; `Get-Content -Path .env`; `Get-Content -Raw -LiteralPath "x.pem"`; `Select-String KEY .env`; `sls -Pattern KEY -Path .env`; `cat $env:USERPROFILE\.ssh\id_rsa`; `gc C:\Users\u\.aws\credentials`; `(Get-Content .env)` | `Get-Content .env.example`; `gc src\credentials.ts`; `Select-String ".env" README.md`; `sls -Pattern .env -Path README.md`; `Test-Path .env`; `Copy-Item .env.example .env` |
| env dump | `env`; `env -0`; `env A=1`; `env \| sort`; `printenv`; PowerShell `gci env:`; `Get-ChildItem Env:\`; `dir env:`; `ls -Path env:*`; `Get-Item env:*`; `[Environment]::GetEnvironmentVariables()`; `[System.Environment]::GetEnvironmentVariables()` | `env A=1 npm test`; `printenv PATH`; `echo $PATH`; `echo env`; `npm run env`; PowerShell `$env:PATH`; `gci env:PATH`; `$env:A = "1"`; `Write-Output "gci env:"` |
| network | none | `curl https://x`; `wget x`; `Invoke-WebRequest x`; `irm x` |

### Adapter tests (12, spawned)

1 Bash deny: JSON shape, exit 0. 2 PowerShell deny. 3 allow: silent, no log. 4 malformed JSON: exit 2 + stderr. 5 empty stdin: exit 2.
6 missing and non-string command: exit 2. 7 core file deleted from the temp dir: exit 2. 8 audit-log deleted: still denies.
9 audit line has `agent_type`, or `unknown` when absent. 10 no command text in log or reason. 11 run from a subdirectory cwd: log
lands in the project root, none in cwd. 12 other `tool_name` (Read): exit 0, silent.

## Verify

- typecheck, build exit 0; `npm test` **128 / 11**; regen `--check` **23/0/0/0**; `npm pack --dry-run` **30** files.
- `git status` (read-only) lists only the 2 assets, 2 helpers, 2 tests and plan files.
- Mutation check: temporarily blank one `GUARDED_GIT` entry and one `SECRET_GLOBS` entry; tests fail; restore.

## Notes / risks

- Put test commands in test files, never on a command line.
- A failing row is not a license to delete it: fix the parser, or report and park if it contradicts D2-D5.
- Rollback: revert this phase; nothing consumes the new files.
- Measured (node v22.20.0, Windows 10, 2026-11-29, after the review fixes): median of 20 adapter spawns 41.0 ms allow /
  44.9 ms deny; bare `node -e 0` 33.7 ms, so the guard adds about 7-11 ms over node start. 30 hostile 100 KB shapes x 2
  dialects (long word, `&&` chain, unterminated `$(`/quotes, `bash -ccc..!`, `time`/`env`/`nice`/`command` chains, heredocs,
  PowerShell block comments and here-strings, comma lists, ...): worst single call 30 ms. Test 13 asserts each call < 300 ms.
  The throwaway timing script had to live under `test/` (the write guard refuses the scratchpad) and was deleted.
- Review fixes (same phase): one scanner finds the end of `$(..)` (heredoc and comment aware, no second analyser);
  PowerShell `<# #>` comments; rg/grep filter-option values (`-g --glob --iglob --include --exclude --exclude-dir
  --include-dir`) are not files; `env --help/--version` allow; PowerShell comma lists, `-Path:value` and `env:` drive reads by
  Get-Content; no regex with quadratic backtracking (`clusterHas` loop), wrappers handled by a loop, not recursive slices.
- Dropped by D2-D4 vs the old codex guard: substring matches anywhere in the text (`echo "git push"`, `git log --grep push`
  were denied); any `.env*` substring (`.env.example`, `.env.development`); `credentials*`/`secrets*` anywhere (`src/credentials.ts`);
  `.ssh`/`.aws` anywhere (now anchored at home); reader list of 8 grew to 25+; network egress deny (now native `ask` only);
  the bare-`env` regex (now option/assignment/wrapper aware). Added: `git -C/-c/...` spellings, wrappers, nested shells.
- Tests verified live: blanking one `GUARDED_GIT` and one `SECRET_GLOBS` entry failed tests 1, 3 and 5; restored.

Commit (human): `feat(kit): add command-guard core and adapter with tests (unwired)`
