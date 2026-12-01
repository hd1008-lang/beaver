// Regenerates .agents/memory/<agent>/MEMORY.md from the per-file entries. Deterministic (no timestamps).
// Never overwrites a legacy MEMORY.md (one without the generated marker).
// Run from the project root: node <path to this file> [agent]
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { MEMORY_DIR, MEMORY_INDEX_MARKER, readMemoryEntries, renderMemoryIndex } from './_docs-shared.mjs';

const only = process.argv[2];
let agents = [];
try {
  agents = readdirSync(MEMORY_DIR, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
} catch {
  console.log('build-memory-index: no ' + MEMORY_DIR + ' directory — nothing to do.');
}
if (only) agents = agents.filter((agent) => agent === only);

for (const agent of agents) {
  const dir = join(MEMORY_DIR, agent);
  const indexPath = join(dir, 'MEMORY.md');
  if (existsSync(indexPath) && !readFileSync(indexPath, 'utf-8').includes(MEMORY_INDEX_MARKER)) {
    console.log('skip ' + agent + ': legacy MEMORY.md — run memory-retro');
    continue;
  }
  const entries = readMemoryEntries(dir);
  writeFileSync(indexPath, renderMemoryIndex(agent, entries));
  console.log(agent + '/MEMORY.md updated — ' + entries.length + ' entr' + (entries.length === 1 ? 'y' : 'ies') + '.');
}
