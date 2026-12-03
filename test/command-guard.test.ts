import { existsSync, mkdirSync, readFileSync, rmSync } from 'fs';
import { join } from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type GuardDir, prepareGuardDir } from './helpers/prepare-guard-dir';
import { runHook } from './helpers/run-hook';

// Spawns the REAL command-guard.mjs adapter (kit-assets, interpolated) against a throwaway
// project dir. Payloads are only fed to the script on stdin; nothing here runs a command.

let dir: GuardDir;
let logPath: string;

beforeEach(() => {
  dir = prepareGuardDir();
  logPath = join(dir.root, '.agents', 'audit.log');
});

afterEach(() => {
  rmSync(dir.root, { recursive: true, force: true });
});

const bash = (command: unknown, extra: Record<string, unknown> = {}) => ({
  tool_name: 'Bash',
  tool_input: { command },
  ...extra,
});

describe('command-guard.mjs adapter', () => {
  it('1: Bash deny emits the hook JSON and exits 0', () => {
    const r = runHook(dir.commandGuard, bash('git push'), { cwd: dir.root });
    expect(r.exitCode).toBe(0);
    const out = JSON.parse(r.stdout);
    expect(out.hookSpecificOutput.hookEventName).toBe('PreToolUse');
    expect(out.hookSpecificOutput.permissionDecision).toBe('deny');
    expect(out.hookSpecificOutput.permissionDecisionReason).toContain('git push is human-only');
  });

  it('2: PowerShell deny', () => {
    const r = runHook(dir.commandGuard, { tool_name: 'PowerShell', tool_input: { command: 'gc .env' } }, { cwd: dir.root });
    expect(r.exitCode).toBe(0);
    expect(JSON.parse(r.stdout).hookSpecificOutput.permissionDecision).toBe('deny');
  });

  it('3: allow is silent and writes no log', () => {
    const r = runHook(dir.commandGuard, bash('git status'), { cwd: dir.root });
    expect(r).toEqual({ stdout: '', stderr: '', exitCode: 0 });
    expect(existsSync(logPath)).toBe(false);
  });

  it('4: malformed JSON exits 2 with a stderr message', () => {
    const r = runHook(dir.commandGuard, null, { cwd: dir.root, rawInput: '{not json' });
    expect(r.exitCode).toBe(2);
    expect(r.stderr).toContain('command-guard');
    expect(r.stdout).toBe('');
  });

  it('5: empty stdin exits 2', () => {
    const r = runHook(dir.commandGuard, null, { cwd: dir.root, rawInput: '' });
    expect(r.exitCode).toBe(2);
    expect(r.stderr).not.toBe('');
  });

  it('6: missing or non-string command exits 2', () => {
    for (const payload of [{ tool_name: 'Bash' }, { tool_name: 'Bash', tool_input: {} }, bash(42), bash(null), bash(['git', 'push'])]) {
      const r = runHook(dir.commandGuard, payload, { cwd: dir.root });
      expect(r.exitCode, JSON.stringify(payload)).toBe(2);
    }
  });

  it('7: core file deleted exits 2', () => {
    rmSync(dir.commandGuardCore);
    const r = runHook(dir.commandGuard, bash('git status'), { cwd: dir.root });
    expect(r.exitCode).toBe(2);
    expect(r.stderr).toContain('command-guard');
  });

  it('8: audit-log deleted still denies, no log', () => {
    rmSync(dir.auditLog);
    const r = runHook(dir.commandGuard, bash('git push'), { cwd: dir.root });
    expect(r.exitCode).toBe(0);
    expect(JSON.parse(r.stdout).hookSpecificOutput.permissionDecision).toBe('deny');
    expect(existsSync(logPath)).toBe(false);
  });

  it('9: audit line carries agent_type, or unknown when absent', () => {
    runHook(dir.commandGuard, bash('git push', { agent_type: 'dev' }), { cwd: dir.root });
    runHook(dir.commandGuard, bash('git push'), { cwd: dir.root });
    const lines = readFileSync(logPath, 'utf-8').trim().split('\n');
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatch(/^\S+ \| dev \| deny \| /);
    expect(lines[1]).toMatch(/^\S+ \| unknown \| deny \| /);
  });

  it('10: neither log nor reason contains the command text', () => {
    const command = 'git push --force origin SECRETMARKER-4711';
    const r = runHook(dir.commandGuard, bash(command), { cwd: dir.root });
    expect(r.stdout).not.toContain('SECRETMARKER');
    expect(r.stdout).not.toContain(command);
    const log = readFileSync(logPath, 'utf-8');
    expect(log).not.toContain('SECRETMARKER');
    expect(log).not.toContain(command);
  });

  it('11: run from a subdirectory, the log lands in the project root', () => {
    const sub = join(dir.root, 'sub', 'deeper');
    mkdirSync(sub, { recursive: true });
    const r = runHook(dir.commandGuard, bash('git push'), { cwd: sub });
    expect(r.exitCode).toBe(0);
    expect(existsSync(logPath)).toBe(true);
    expect(existsSync(join(sub, '.agents'))).toBe(false);
  });

  it('12: other tool_name exits 0, silent', () => {
    const r = runHook(dir.commandGuard, { tool_name: 'Read', tool_input: { file_path: '.env' } }, { cwd: dir.root });
    expect(r).toEqual({ stdout: '', stderr: '', exitCode: 0 });
  });
});
