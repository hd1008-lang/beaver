---
id: "0026"
title: "Generated .gitignore does not ignore .env.production and .env.staging"
status: resolved
source: plans/.archive/claude-command-guard/04-docs-and-close.md
severity: low
created: 2026-11-29
---

## Symptom

Layer 1 of command-guard denies `Read(**/.env.production)` and `Read(**/.env.staging)`, but the `.gitignore` files that beaver generates do not ignore them, so such a file can be committed. Checked by reading the templates (2026-11-29):

- `src/scaffold/react-vite/templates/gitignore.ts` (used by FSD and BPR layouts via `fsd-layout.ts` and `bpr-layout.ts`, and reused by the chrome-extension layout `src/scaffold/chrome-extension/templates/layout.ts`) ignores `.env`, `.env.local`, `.env.*.local`, un-ignores `!.env.example`, and also has `*.local` and `.agents/audit.log`. It does not ignore `.env.production`, `.env.staging`, `.env.development` or `.env.test`.
- `src/scaffold/backend/templates/gitignore.ts` (used by `node-layout.ts`) ignores `.env`, `.env.local`, `.env.*.local`, un-ignores `!.env.example`, and has `.agents/audit.log`. No `*.local`, and the same four files are not ignored.

`.env.development` and `.env.test` are deliberately readable and not ignored (committed non-secret defaults by Vite/Next convention), so only production and staging are in question.

## Tried

Nothing; found while writing the command-guard docs.

## Why parked

Out of scope for plan 0022 (no template change there); it changes emitted files and snapshots.

## Suggested direction

Decide whether to add `.env.production` and `.env.staging` to both templates (conditional on nothing, like the existing lines), update snapshots, and say in the security-hardening spec which env files are ignored vs readable. The decision is the user's, since some teams commit `.env.production` for public build-time values.

## Resolution

Resolved 2026-12-01 by the user's decision: `.env.production` and `.env.staging` are now ignored, unconditionally, right after `.env.*.local` (before `!.env.example`) in `src/scaffold/react-vite/templates/gitignore.ts` (also used by the chrome-extension layout) and `src/scaffold/backend/templates/gitignore.ts`. `.env.development` and `.env.test` stay un-ignored on purpose. Teams that commit `.env.production` for public build-time values must use `git add -f`. The kit-only backend skeleton emits no `.gitignore` (only lists it in the dev write scope) and `shared/docker.ts` already excludes `.env.*` from images, so nothing else needed changing. The repo's own `.gitignore` has the same two lines plus `!.env.example`, added by the main session with the user's approval (it is outside dev's write scope).
