// Mechanically checks derived invariants between the AGENTS registry, emitted
// agent .md files, and the guard. Generated from the AGENTS registry at scaffold
// time — do not edit by hand.
// Run from the project root: node .beaver/scripts/validate-structure.mjs
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { MEMORY_DIR, MEMORY_INDEX_MARKER, MEMORY_TYPES, readMemoryEntries, renderMemoryIndex } from './_docs-shared.mjs';

// Baked at scaffold time from the AGENTS registry.
const WRITE_SCOPES = {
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

// Minimal frontmatter parser (no external deps — inlined from _docs-shared.mjs pattern).
function parseFrontmatter(content) {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return null;
  const meta = {};
  for (const line of match[1].split('\n')) {
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    let value = line.slice(idx + 1).trim();
    if (!key) continue;
    // Strip inline comments.
    value = value.replace(/\s+#.*$/, '').trim();
    if (value.startsWith('[') && value.endsWith(']')) {
      const inner = value.slice(1, -1).trim();
      meta[key] = inner === ''
        ? []
        : inner.split(',').map((item) => item.trim().replace(/^['"]|['"]$/g, ''));
    } else {
      meta[key] = value.replace(/^['"]|['"]$/g, '');
    }
  }
  return meta;
}

const AGENTS_DIR = '.claude/agents';
const errors = [];

// 1. Read and parse all agent .md files.
let agentFiles;
try {
  agentFiles = readdirSync(AGENTS_DIR).filter((f) => f.endsWith('.md'));
} catch {
  console.error('validate-structure: cannot read ' + AGENTS_DIR);
  process.exit(1);
}

const parsed = [];
for (const file of agentFiles) {
  const fullPath = join(AGENTS_DIR, file);
  const content = readFileSync(fullPath, 'utf-8');
  const fm = parseFrontmatter(content);
  if (!fm) {
    errors.push(file + ': missing frontmatter block');
    continue;
  }
  const name = fm.name ?? file.replace(/\.md$/, '');
  const toolsRaw = fm.tools ?? '';
  parsed.push({ file, name, toolsRaw });
}

// 2. Check read-only constraint: if writeScope is empty, tools must not include Write or Edit.
for (const { file, name, toolsRaw } of parsed) {
  if (!(name in WRITE_SCOPES)) continue; // unknown agent — skip
  const scope = WRITE_SCOPES[name];
  if (scope.length > 0) continue; // write-capable agent — constraint does not apply
  // Read-only agent: assert no Write/Edit in tools list.
  const tools = toolsRaw.split(',').map((t) => t.trim());
  for (const tool of tools) {
    if (tool === 'Write' || tool === 'Edit') {
      errors.push(
        file + ': read-only agent "' + name + '" must not have "' + tool +
        '" in its tools: list (writeScope is empty)'
      );
    }
  }
}

// 3. Check uniqueness of primary owned directories (first element of writeScope).
const primaryDirOwners = {};
for (const [agentName, scope] of Object.entries(WRITE_SCOPES)) {
  if (scope.length === 0) continue; // read-only agents have no primary dir
  const primaryDir = scope[0];
  if (primaryDirOwners[primaryDir]) {
    errors.push(
      'agents "' + primaryDirOwners[primaryDir] + '" and "' + agentName +
      '" share the same primary owned directory "' + primaryDir + '"'
    );
  } else {
    primaryDirOwners[primaryDir] = agentName;
  }
}

// 4. Per-file agent memory: one fact per .agents/memory/<agent>/<slug>.md plus a
// generated MEMORY.md index. A marker-less MEMORY.md is legacy: WARN only, and the
// other memory checks are skipped for that agent.
const warnings = [];
let memoryAgents = [];
try {
  memoryAgents = readdirSync(MEMORY_DIR);
} catch {
  // No memory directory — nothing to check.
}
for (const agent of memoryAgents) {
  const dir = join(MEMORY_DIR, agent);
  const memPath = MEMORY_DIR + '/' + agent + '/MEMORY.md';
  let index;
  try {
    index = readFileSync(join(dir, 'MEMORY.md'), 'utf-8').replace(/\r\n/g, '\n');
  } catch {
    continue; // not an agent memory directory
  }
  if (!index.includes(MEMORY_INDEX_MARKER)) {
    warnings.push(memPath + ': legacy format, run memory-retro');
    continue;
  }
  const entries = readMemoryEntries(dir);
  for (const { slug, fm, lineCount } of entries) {
    const where = MEMORY_DIR + '/' + agent + '/' + slug + '.md';
    if (!fm) {
      errors.push(where + ': missing frontmatter block');
    } else {
      if (fm.name !== slug) errors.push(where + ': name "' + fm.name + '" must equal the filename slug "' + slug + '"');
      if (!fm.description) errors.push(where + ': description is missing');
      else if (fm.description.length > 150) warnings.push(where + ': description is ' + fm.description.length + ' chars (max 150)');
      if (!MEMORY_TYPES.includes(fm.type)) errors.push(where + ': type "' + fm.type + '" must be one of ' + MEMORY_TYPES.join(', '));
      const kws = fm.keywords;
      if (!Array.isArray(kws) || kws.length < 1 || kws.length > 8 || !kws.every((k) => /^[a-z0-9][a-z0-9-]*$/.test(k))) {
        errors.push(where + ': keywords must be an array of 1-8 lowercase terms');
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(fm.updated ?? '')) errors.push(where + ': updated must be YYYY-MM-DD');
    }
    if (lineCount >= 120) errors.push(where + ': entry is ' + lineCount + ' lines (limit 120) — split or trim it');
    else if (lineCount > 60) warnings.push(where + ': entry is ' + lineCount + ' lines (over 60)');
  }
  if (entries.length >= 120) errors.push(MEMORY_DIR + '/' + agent + ': ' + entries.length + ' entries (limit 120) — run memory-retro');
  else if (entries.length > 60) warnings.push(MEMORY_DIR + '/' + agent + ': ' + entries.length + ' entries (over 60) — run memory-retro');
  if (index !== renderMemoryIndex(agent, entries)) {
    errors.push(memPath + ': stale index — run node .beaver/scripts/build-memory-index.mjs');
  }
}

for (const warning of warnings) console.warn('validate-structure: WARN ' + warning);
if (errors.length > 0) {
  console.error('validate-structure: failed with ' + errors.length + ' error(s):');
  for (const error of errors) console.error('  - ' + error);
  process.exit(1);
}
console.log('validate-structure: passed.');
