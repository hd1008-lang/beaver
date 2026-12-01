---
name: go-stdlib-jwt-strictness
description: Hand-rolled Go HS256 verify traps: base64 decoders skip CR/LF, null decodes silently, header alg must be checked, hash PBKDF2 outside the store lock.
type: gotcha
keywords: [go, jwt, hs256, base64, pbkdf2, auth, strict]
updated: 2026-12-01
---

Templates `templates/go/auth-*.ts` (plan backend-fullstack/05, JWT slice):
- `base64.RawURLEncoding.Strict()` rejects padding and stray trailing bits but still SKIPS `\r` and `\n`; reject them explicitly before decoding.
- `json.Unmarshal` of `null` into a plain `string`/`float64` succeeds with the zero value; decode into `*string`/`*float64` and require non-nil (sub, exp).
- Node ignores the header and accepts a token without `exp`; Go requires `alg == "HS256"` and `exp`, so those tokens are 401 in Go, 200 in Node (recorded deviation).
- Compute PBKDF2 (600000 iterations) before `store.Update`, never inside the locked mutate; the duplicate-email check stays inside it.
- Escape `\r\n` as `\\r\\n` in TS template literals; shell heredocs halve the backslashes, so write templates with Write/Edit.
