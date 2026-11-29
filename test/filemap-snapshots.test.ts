import { describe, expect, it } from 'vitest';
import { buildHarnessFileMap, HarnessParams } from '@src/scaffold/shared/harness-setup';
import { beaverParams } from './helpers/beaver-params';

// Snapshot coverage for buildHarnessFileMap across the provider × testing matrix.
// Layout (FSD/BPR) is a project-type-owned concern (project sections/conventions
// skill/dev agent are passed in as opaque strings) — it does not feed
// HarnessParams, so it is out of scope for these harness-map snapshots.

const PROVIDERS = ['claude', 'codex', 'both'] as const;

const withTesting = (params: HarnessParams): HarnessParams => ({
  ...params,
  testing: {
    testWriterAgent: '# test-writer\n\nplaceholder test-writer agent body.\n',
    testAuthorSkill: '# test-author skill\n\nplaceholder test-author skill body.\n',
  },
});

const combos = PROVIDERS.flatMap((provider) => [
  { name: `${provider}-no-testing`, params: { ...beaverParams, provider } },
  { name: `${provider}-testing`, params: withTesting({ ...beaverParams, provider }) },
]);

describe('filemap snapshots', () => {
  for (const { name, params } of combos) {
    it(`${name}: structure`, () => {
      const files = buildHarnessFileMap(params);
      const paths = files.map((f) => f.relativePath).sort();
      expect(paths).toMatchSnapshot();
    });
  }

  // Full-content snapshot for one combo only (both + testing) — keeps snapshot
  // churn reviewable (see phase 07 notes: do not snapshot all 6 combos' content).
  it('both-testing: full content', () => {
    const files = buildHarnessFileMap(withTesting({ ...beaverParams, provider: 'both' }));
    const sorted = [...files].sort((a, b) => a.relativePath.localeCompare(b.relativePath));
    expect(sorted).toMatchSnapshot();
  });

  describe('invariants', () => {
    for (const { name, params } of combos) {
      it(`${name}: no duplicate relativePath`, () => {
        const files = buildHarnessFileMap(params);
        const paths = files.map((f) => f.relativePath);
        expect(new Set(paths).size).toBe(paths.length);
      });
    }

    it('codex-only render emits no .claude/ paths', () => {
      const files = buildHarnessFileMap({ ...beaverParams, provider: 'codex' });
      const claudePaths = files.filter((f) => f.relativePath.startsWith('.claude/'));
      expect(claudePaths).toEqual([]);
    });

    it('codex-only + testing render emits no .claude/ paths', () => {
      const files = buildHarnessFileMap(withTesting({ ...beaverParams, provider: 'codex' }));
      const claudePaths = files.filter((f) => f.relativePath.startsWith('.claude/'));
      expect(claudePaths).toEqual([]);
    });

    it('claude-only render emits no .codex/ paths', () => {
      const files = buildHarnessFileMap({ ...beaverParams, provider: 'claude' });
      const codexPaths = files.filter((f) => f.relativePath.startsWith('.codex/'));
      expect(codexPaths).toEqual([]);
    });

    it('claude-only + testing render emits no .codex/ paths', () => {
      const files = buildHarnessFileMap(withTesting({ ...beaverParams, provider: 'claude' }));
      const codexPaths = files.filter((f) => f.relativePath.startsWith('.codex/'));
      expect(codexPaths).toEqual([]);
    });
  });
});
