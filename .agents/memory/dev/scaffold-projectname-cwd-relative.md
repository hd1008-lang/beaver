---
name: scaffold-projectname-cwd-relative
description: scaffold{ReactVite,Backend,Fullstack} resolve cart.projectName against process.cwd(); non-interactive callers chdir and pass the basename.
type: gotcha
keywords: [scaffold, projectname, cwd, fixture, ci]
updated: 2026-11-29
---
`scaffoldReactVite(cart)` treats `cart.projectName` as a bare directory name relative to `process.cwd()`. An absolute path breaks slug-derived nested paths such as `.claude/skills/${projectName}-conventions/`.

**How to apply:** for non-interactive or CI entry points, `process.chdir()` into the target's parent and pass only `path.basename(targetPath)`, as `test/helpers/scaffold-fixture.ts`, `scaffold-backend-fixture.ts` and `scaffold-fullstack-fixture.ts` do.
