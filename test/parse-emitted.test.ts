import { describe, expect, it } from 'vitest';
import { buildKitFileMap } from '@src/scaffold/shared/kit-setup';
import { beaverParams } from './helpers/beaver-params';

// Every emitted .json file must be syntactically valid — catches broken
// interpolation (e.g. an unescaped value producing invalid JSON) that a
// pure string-content test wouldn't notice.

const files = buildKitFileMap({
  ...beaverParams,
  testing: {
    testWriterAgent: '# test-writer\n\nplaceholder test-writer agent body.\n',
    testAuthorSkill: '# test-author skill\n\nplaceholder test-author skill body.\n',
  },
});

describe('parse-emitted (testing render)', () => {
  const jsonFiles = files.filter((f) => f.relativePath.endsWith('.json'));

  it('has at least one .json file to check', () => {
    expect(jsonFiles.length).toBeGreaterThan(0);
  });

  for (const file of jsonFiles) {
    it(`${file.relativePath} is valid JSON`, () => {
      expect(() => JSON.parse(file.content)).not.toThrow();
    });
  }
});
