---
name: byte-identical-render-diff
description: When moving templates out of TS literals into kit-assets, diff BEFORE/AFTER renders of buildKitFileMap byte for byte
type: gotcha
keywords: [render, diff, refactor, extraction, kit-assets, crlf, newline]
updated: 2026-11-29
---

When extracting template literals from `src/scaffold/shared/kit-setup.ts` into files, plan a BEFORE render of `buildKitFileMap` (fixed params, testing on/off) and diff it against AFTER; they must be byte-identical.

**Why:** the classic failure is an editor-added trailing newline. Checked-in assets are also subject to git autocrlf, which template literals never were; `.gitattributes` must keep `kit-assets/** text eol=lf`.

**Windows, working tree vs `git archive`:** comparing renders of the working tree with renders of a `git archive` extraction reports false differences, because autocrlf leaves CRLF on one side of files not pinned to LF. Strip CR (`\r\n` to `\n`) on both sides before diffing.
