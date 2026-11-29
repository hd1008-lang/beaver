---
name: byte-identical-render-diff
description: When moving templates out of TS literals into kit-assets, diff BEFORE/AFTER renders of buildKitFileMap byte for byte
type: gotcha
keywords: [render, diff, refactor, extraction, kit-assets, crlf, newline]
updated: 2026-11-29
---

When extracting template literals from `src/scaffold/shared/kit-setup.ts` into files, plan a BEFORE render of `buildKitFileMap` (fixed params, all provider modes x testing on/off) and diff it against AFTER; they must be byte-identical.

**Why:** the classic failure is an editor-added trailing newline. Checked-in assets are also subject to git autocrlf, which template literals never were; `.gitattributes` must keep `kit-assets/** text eol=lf`.
