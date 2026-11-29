// agent-guard-core.mjs — shared ACL logic for the guard adapter.
// Pure logic only: no process.exit(), no process.stdout.write(), no fs side effects.
// agent-guard.mjs (the Claude adapter) imports from here.
// Generated from the AGENTS registry at scaffold time — do not edit by hand.

import { posix } from 'path';

export const WRITE_SCOPES = {
  "dev": [
    "src/",
    "test/",
    "package.json",
    "tsconfig.json",
    "vite.config.ts",
    "biome.json",
    "eslint.config.js",
    ".github/",
    ".beaver/backlog/",
    ".beaver/plans/",
    "kit-assets/"
  ],
  "docs-writer": [
    ".beaver/docs/"
  ],
  "planner": [
    ".beaver/plans/"
  ],
  "advisor": [],
  "scout": []
};

// Splits a path into { drive, abs, path } with `path` resolved by posix rules.
// Returns null for forms that cannot be placed under a project root: UNC paths
// and drive-relative paths such as `C:src/app.ts`.
function parsePath(p, strict) {
  p = p.replace(/\\/g, '/');
  if (p.startsWith('//')) return null;
  let drive = '';
  const m = /^([A-Za-z]):/.exec(p);
  if (m) {
    drive = m[1];
    p = p.slice(2);
    if (!p.startsWith('/')) return null;
  }
  // NTFS (checked on the RAW segments, before `..` can cancel them): a `:` in a
  // segment is an alternate data stream, and Windows strips trailing dots and
  // spaces, so `src/.. /x` or `src/..../x` reaches a different directory than the
  // string we compare. Only the file path is checked; cwd is not user-controlled,
  // so an absolute path under a cwd that itself has such a segment is denied.
  if (strict && p.split('/').some((s) => s !== '.' && s !== '..' && s !== '' && (s.includes(':') || /[. ]$/.test(s)))) {
    return null;
  }
  return { drive, abs: p.startsWith('/'), path: posix.normalize(p || '.') };
}

// Returns the project-relative resolved path, or null when it is outside the
// project root or uses a form we refuse to judge.
function toProjectRelative(filePath, cwd) {
  const file = parsePath(filePath, true);
  if (!file) return null;
  let rel = file.path;
  if (file.abs) {
    if (!cwd) return null;
    const base = parsePath(cwd);
    if (!base) return null;
    const prefix = base.path.endsWith('/') ? base.path : base.path + '/';
    let a = file.drive + file.path;
    let b = base.drive + prefix;
    // Windows drive-letter paths are case-insensitive; POSIX paths are not.
    if (file.drive) {
      a = a.toLowerCase();
      b = b.toLowerCase();
    }
    if (!a.startsWith(b)) return null;
    rel = file.path.slice(prefix.length);
    if (rel === '') rel = '.';
  } else if (file.drive) {
    return null;
  }
  if (rel === '..' || rel.startsWith('../')) return null;
  return rel;
}

/**
 * Determine whether an agent is allowed to write to a given file path.
 *
 * @param {string} agentType  - The agent name (e.g. "dev", "planner").
 * @param {string} filePath   - The absolute or project-relative path being written.
 * @param {string} cwd        - The project root (used to compute a relative path).
 * @returns {{ decision: 'allow' | 'deny' | 'pass', reason?: string }}
 *   - 'allow'  — agent is permitted to write this path.
 *   - 'deny'   — agent is NOT permitted; reason string is set.
 *   - 'pass'   — unknown agent or no file path; caller should exit 0 silently.
 */
export function checkWritePermission(agentType, filePath, cwd) {
  // Unknown agent or main thread — pass through.
  if (!agentType || !(agentType in WRITE_SCOPES)) {
    return { decision: 'pass' };
  }

  if (!filePath) {
    return { decision: 'pass' };
  }

  // Resolve once (separators, `.`, `..`, duplicate slashes) and make the path
  // project-relative, before BOTH the memory branch and the scope branch.
  // Handles POSIX (/repo/...) and Windows (C:\repo\... or C:/repo/...) paths.
  const rel = toProjectRelative(filePath, cwd);
  if (rel === null) {
    return {
      decision: 'deny',
      reason: `${agentType} may not write outside the project root or through an unsupported path form. Blocked write to ${filePath}.`,
    };
  }

  const allowedPrefixes = WRITE_SCOPES[agentType];

  // Always allow an agent to write its own memory directory (implicit, even for read-only agents).
  // Memory lives at the provider-neutral path .agents/memory/<agentType>/.
  const memoryPrefix = `.agents/memory/${agentType}/`;
  if (rel.startsWith(memoryPrefix)) {
    return { decision: 'allow' };
  }

  // Read-only agents (empty writeScope): deny all other writes.
  if (allowedPrefixes.length === 0) {
    return {
      decision: 'deny',
      reason: `read-only agent may not write any file. ${agentType} attempted to write ${filePath}. Route implementation to the dev agent instead.`,
    };
  }

  // Allow if path is within the agent's declared scope.
  const allowed = allowedPrefixes.some((prefix) => rel.startsWith(prefix));
  if (allowed) {
    return { decision: 'allow' };
  }

  return {
    decision: 'deny',
    reason: `${agentType} may only write under [${allowedPrefixes.join(', ')}] (and ${memoryPrefix}). Blocked write to ${filePath}. Route to the correct agent instead.`,
  };
}
