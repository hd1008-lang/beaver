---
name: docs-spec-crlf-line-endings
description: Git stores docs as LF; the Windows working copy (autocrlf) mixes CRLF and LF per file. Check git ls-files --eol before editing.
type: gotcha
keywords: [crlf, lf, line-endings, autocrlf, eol, edit, docs]
updated: 2026-12-01
---

# Docs line endings: LF in git, mixed in the working copy

Git stores every `.beaver/docs/**/*.md` file as LF (`i/lf`). On this Windows checkout
`core.autocrlf` is `true`, so each working-copy file can end up as either CRLF or LF.
The ending is not a property of the doc type: as of 2026-12-01, `.beaver/docs/features/react-vite/react-vite.spec.en.md`
and `features/kit-only/kit-only.spec.en.md` are `w/crlf`, while `features/beaver-kit/beaver-kit.spec.en.md`,
`features/security-hardening/security-hardening.spec.en.md` and `INDEX.md` are `w/lf`.

Check the current ending before editing:

`git ls-files --eol <file>`

Keep the file's working-copy ending. Git normalizes on commit, so the line ending does not need to match
across files. Edit (or a multi-line insert) can write LF into a CRLF file and leave it with mixed endings.
To verify: `grep -c $'\r$' <file>` against `wc -l <file>`; equal counts mean all-CRLF, zero means all-LF.
