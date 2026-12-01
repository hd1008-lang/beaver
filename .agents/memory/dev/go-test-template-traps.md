---
name: go-test-template-traps
description: Go *_test.go templates: use String.raw, headers only for the 413 TCP test, godotenv leaks env, x-gzip is 415, one-line structs fail gofmt.
type: gotcha
keywords: [go, test, string-raw, gofmt, godotenv, 413, template]
updated: 2026-12-01
---

For `templates/go/test-*.ts` (plan backend-fullstack/05, testing slice):
- Wrap Go test sources in `String.raw` so `\r\n` and `\"` stay as written; only `${...}` interpolates and a backtick (Go raw string, struct tag) is impossible: use double-quoted strings and tag-less structs.
- Conditional blocks change gofmt alignment (struct fields, map values): render all four combos and run `gofmt -l .`; fix by hand from `gofmt -d`.
- 413 over `BodyLimit`: send only the headers with `Content-Length: 102401` over a real listener; writing the body while fasthttp closes can reset the connection.
- `godotenv.Load` calls `os.Setenv` and is not undone by the test: call `t.Setenv` (also with `""`) for each key first, and `t.Chdir(t.TempDir())`.
- The body middleware accepts only `gzip`, `deflate`, `br`, `identity`; `x-gzip` is a 415.
- Do not call `t.Fatal` from goroutines: `exchange` uses `t.Errorf` and returns an empty reply.
