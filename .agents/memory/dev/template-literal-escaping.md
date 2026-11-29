---
name: template-literal-escaping
description: Emitting regex, shell, Dockerfile or compose syntax from TS template literals needs extra backslashes; verify via a render.
type: gotcha
keywords: [template-literal, escaping, regex, dockerfile, compose, snapshot]
updated: 2026-11-29
---
- Values interpolated with `${...}` at runtime pass their backslashes through untouched. Only literal regex syntax written directly in the outer template source (e.g. `\b`, `\s`) needs `\\b` / `\\s`.
- A literal `${VAR:-default}` (compose/shell parameter expansion) must be written `\${VAR:-default}` or JS interpolation swallows it (see `src/scaffold/shared/docker.ts`, `"\${APP_PORT:-8282}:..."`).
- A literal two-char `\r` (e.g. `sed -i 's/\\r$//'` in the Dockerfile template) must be written `\\r`, or JS collapses it to a CR control byte.
- These failures are silent: `tsc` and `npm test` miss them unless a snapshot asserts the exact string. Render with a throwaway tsx script and inspect the output instead of reasoning about escaping.
- Backend test templates avoid nesting backtick template literals by using string concatenation (header comment of `src/scaffold/backend/templates/node/tests.ts`).

Confirmed 2026-08-09 writing `docker.ts`.
