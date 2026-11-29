// command-guard.mjs — Claude adapter for the shell command guard (Bash and PowerShell tools).
// Reads Claude's PreToolUse payload (stdin), calls checkCommand() from command-guard-core.mjs,
// and emits Claude's hookSpecificOutput deny format. Accident prevention, not a security boundary.
//
// Exit codes: 0 = allow, or deny via JSON on stdout. 2 = the guard itself failed (bad input, core
// missing or throwing); exit 2 blocks the call on every Claude Code version. Audit-log problems never
// change the decision. Deny reasons are fixed text and never contain the command (it may hold secrets).
import { readFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';

const fail = (message) => {
  process.stderr.write(`command-guard: ${message}\n`);
  process.exit(2);
};

let payload;
try {
  payload = JSON.parse(readFileSync(0, 'utf-8'));
} catch {
  fail('hook input is empty or not valid JSON');
}
if (payload === null || typeof payload !== 'object') fail('hook input is not a JSON object');

const tool = payload.tool_name;
if (tool !== 'Bash' && tool !== 'PowerShell') process.exit(0);

const command = payload.tool_input?.command;
if (typeof command !== 'string') fail('tool_input.command is missing or not a string');

let core;
try {
  core = await import('../../.beaver/scripts/command-guard-core.mjs');
} catch {
  fail('cannot load command-guard-core.mjs');
}

let result;
try {
  result = core.checkCommand(command, tool === 'PowerShell' ? 'powershell' : 'bash');
} catch {
  fail('command-guard-core.mjs threw');
}
if (result?.decision === 'allow') process.exit(0);
if (result?.decision !== 'deny') fail('command-guard-core.mjs returned an unexpected result');

const reason = String(result.reason ?? 'Blocked by command-guard.');

// audit-log.mjs writes relative to cwd, and a session's shell may have moved: go to the project root first.
try {
  process.chdir(resolve(dirname(fileURLToPath(import.meta.url)), '..', '..'));
  const { appendAuditLog } = await import('../../.beaver/scripts/audit-log.mjs');
  const agentType = typeof payload.agent_type === 'string' ? payload.agent_type.replace(/[\r\n|]/g, ' ') : undefined;
  appendAuditLog({ agentType, reason });
} catch {
  // Logging must never change the decision.
}

process.stdout.write(
  JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason: reason,
    },
  })
);
process.exit(0);
