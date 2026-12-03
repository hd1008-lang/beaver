---
name: shell-parser-single-scanner
description: command-guard-core parses $(..) by re-calling its one scan(); a separate close-paren finder desynced on heredocs/comments inside $(..).
type: gotcha
keywords: [command-guard, parser, scanner, heredoc, substitution, shell]
updated: 2026-11-29
---
In `kit-assets/scripts/command-guard-core.mjs` the end of a `$(..)` is found by calling `scan()` again from just after `$(` in stop mode (see the header comment near "There is ONE scanner"). Phase 01 review of plan 0022 replaced a separate close-paren finder with this, because a second analyser disagreed with the main one about quotes, comments and heredocs inside `$(..)`.

**Why:** two hand-written shell analysers drift; a mismatch makes a denied command look like data (or the reverse).

**How to apply:** when extending the guard (new quoting form, new heredoc/comment rule), change `scan()` only and add a matrix row in `test/command-guard-core.test.ts`; never add a second paren/quote matcher. Do not use regexes with nested quantifiers on raw command text (a 100 KB input must stay under 300 ms, test 13).
