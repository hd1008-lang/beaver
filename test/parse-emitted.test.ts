import { describe, expect, it } from 'vitest';
import { buildKitFileMap } from '@src/scaffold/shared/kit-setup';
import { getBackendFileMap } from '@src/scaffold/backend/templates/backend-map';
import { getFullstackFileMap } from '@src/scaffold/fullstack/templates/fullstack-map';
import { MENU_OPTIONS_LEVEL_1 } from '@src/constants';
import { BackendCore, FullstackCore } from '@src/types';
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

// Backend and fullstack maps add hand-written JSON (package.json, tsconfig.json, data/db.json)
// that the kit render above never touches.
const backendCart = (language: BackendCore['language'], auth: BackendCore['auth'], testing: BackendCore['testing']): BackendCore => ({
  type: MENU_OPTIONS_LEVEL_1.BackendApi.value,
  projectName: 'my-api',
  language,
  database: 'JSON_FILE',
  auth,
  testing,
  ai: 'NOT_USING',
  productDescription: 'a test backend',
});

const fullstackCart = (
  language: FullstackCore['language'],
  layout: FullstackCore['layout'],
  auth: FullstackCore['auth'],
  testing: FullstackCore['testing']
): FullstackCore => ({
  type: MENU_OPTIONS_LEVEL_1.Fullstack.value,
  projectName: 'my-app',
  layout,
  router: 'TANSTACK_ROUTER',
  stateManagement: 'ZUSTAND',
  query: 'TANSTACK_QUERY',
  css: 'TAILWIND',
  linter: 'BIOME',
  language,
  database: 'JSON_FILE',
  auth,
  testing,
  ai: 'NOT_USING',
  productDescription: 'a test fullstack project',
});

const AUTHS = ['NOT_USING', 'JWT'] as const;
const TESTINGS = ['NOT_USING', 'STANDARD'] as const;
const LANGUAGES = ['GO_FIBER', 'NODE_EXPRESS'] as const;

describe('parse-emitted (backend and fullstack maps)', () => {
  for (const language of LANGUAGES) {
    for (const auth of AUTHS) {
      for (const testing of TESTINGS) {
        it(`backend ${language} auth=${auth} testing=${testing}: every .json parses`, () => {
          const jsonFiles = getBackendFileMap(backendCart(language, auth, testing)).filter((f) =>
            f.relativePath.endsWith('.json')
          );
          if (language === 'NODE_EXPRESS') expect(jsonFiles.length).toBeGreaterThan(0);
          for (const file of jsonFiles) {
            expect(() => JSON.parse(file.content), file.relativePath).not.toThrow();
          }
        });

        for (const layout of ['FSD', 'BPR'] as const) {
          it(`fullstack ${language}-${layout} auth=${auth} testing=${testing}: every .json parses`, () => {
            const jsonFiles = getFullstackFileMap(fullstackCart(language, layout, auth, testing)).filter((f) =>
              f.relativePath.endsWith('.json')
            );
            const paths = jsonFiles.map((f) => f.relativePath);
            expect(paths).toContain('data/db.json');
            expect(paths).toContain('web/package.json');
            expect(paths).toContain('web/tsconfig.json');
            for (const file of jsonFiles) {
              expect(() => JSON.parse(file.content), file.relativePath).not.toThrow();
            }
          });
        }
      }
    }
  }
});
