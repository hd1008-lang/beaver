import { describe, expect, it } from 'vitest';
import { buildKitFileMap, KitParams } from '@src/scaffold/shared/kit-setup';
import { beaverParams } from './helpers/beaver-params';

// Snapshot coverage for buildKitFileMap across the testing on/off matrix.
// Layout (FSD/BPR) is a project-type-owned concern (project sections/conventions
// skill/dev agent are passed in as opaque strings) — it does not feed
// KitParams, so it is out of scope for these kit-map snapshots.

const withTesting = (params: KitParams): KitParams => ({
  ...params,
  testing: {
    testWriterAgent: '# test-writer\n\nplaceholder test-writer agent body.\n',
    testAuthorSkill: '# test-author skill\n\nplaceholder test-author skill body.\n',
  },
});

const combos = [
  { name: 'no-testing', params: beaverParams },
  { name: 'testing', params: withTesting(beaverParams) },
];

describe('filemap snapshots', () => {
  for (const { name, params } of combos) {
    it(`${name}: structure`, () => {
      const files = buildKitFileMap(params);
      const paths = files.map((f) => f.relativePath).sort();
      expect(paths).toMatchSnapshot();
    });
  }

  // Full-content snapshot for one combo only (testing) — keeps snapshot
  // churn reviewable (see phase 07 notes: do not snapshot every combo's content).
  it('testing: full content', () => {
    const files = buildKitFileMap(withTesting(beaverParams));
    const sorted = [...files].sort((a, b) => a.relativePath.localeCompare(b.relativePath));
    expect(sorted).toMatchSnapshot();
  });

  describe('invariants', () => {
    for (const { name, params } of combos) {
      it(`${name}: no duplicate relativePath`, () => {
        const files = buildKitFileMap(params);
        const paths = files.map((f) => f.relativePath);
        expect(new Set(paths).size).toBe(paths.length);
      });
    }
  });
});
