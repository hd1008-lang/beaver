---
name: fiber-v3-test-and-body-traps
description: Fiber v3.7.0 traps for Go templates: recover pkg shadows builtin, app.Test hides 413, c.Body() fails silently, params stay percent-encoded.
type: gotcha
keywords: [fiber, go, app-test, body, recover, params, cors]
updated: 2026-12-01
---

Verified against the installed source of fiber v3.7.0 (plan backend-fullstack/05, Findings section):
- Import `middleware/recover` with an alias; the package name shadows the `recover()` builtin.
- `app.Test` returns `(nil, err)` for fasthttp-level rejections (body over `BodyLimit`); test 413 over a real `app.Listener` + raw TCP.
- `c.Body()` writes 413/415/501 itself and returns the error text as the body; check `c.Response().StatusCode()` after it.
- `c.Params` keeps non-unreserved escapes encoded (`%2F`, `%20`) and passes a malformed escape through: `url.PathUnescape` once in the handler.
- `cors.New` panics on an invalid origin and treats an empty list or `*` as allow-all; `static.New("")` panics.
- Unknown HTTP methods get a non-enveloped 501 from fasthttp; cannot be fixed in handlers.
