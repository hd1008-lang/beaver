// Names the user may type are [a-zA-Z0-9_-] (see the project-name validator), so the
// module path is derived, never taken verbatim:
//  - lower-cased and stripped of leading `_`/`-` (a path element may not start oddly,
//    and gofmt/go list are happier without it);
//  - empty becomes `app`;
//  - prefixed with `example.com/` so a name like `net`, `test` or `cmd` can never collide
//    with a standard-library import path;
//  - names Go rejects as a path element (`vendor`, Windows device names) get `-app`.
// One helper feeds go.mod and every import, so they cannot drift.
const REJECTED_ELEMENTS = new Set([
  'vendor',
  'con',
  'prn',
  'aux',
  'nul',
  ...Array.from({ length: 9 }, (_, i) => `com${i + 1}`),
  ...Array.from({ length: 9 }, (_, i) => `lpt${i + 1}`),
]);

export const goModulePath = (projectName: string): string => {
  let element = projectName.toLowerCase().replace(/^[_-]+/, '');
  if (element === '') element = 'app';
  if (REJECTED_ELEMENTS.has(element)) element = `${element}-app`;
  return `example.com/${element}`;
};
