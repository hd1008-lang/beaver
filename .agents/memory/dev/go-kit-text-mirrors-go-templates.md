---
name: go-kit-text-mirrors-go-templates
description: Go kit text (kit-go.ts) restates the real ./go/ templates; pins are parsed from go-mod.ts, layerEnum must match internal/ packages, no test-writer.
type: gotcha
keywords: [go, kit-go, layerenum, pins, test-writer, backend-kit, fiber]
updated: 2026-12-02
---

- `src/scaffold/backend/templates/kit-go.ts` (dispatched from `getBackendKitFileMap`) states facts about `templates/go/*`: file names, `jsonBody`, `paramID`, pathless `notFound`, PORT 8080. Renaming a Go package or file means editing the kit text in the same change.
- Pins (Go minor, Fiber, godotenv) are regex-parsed from `goModTemplate`; never hardcode them a second time. `test/backend-kit.test.ts` reads the same template to assert the match.
- `layerEnum` = `cmd, config, server, httperr, note, store, jsonrepo, [auth, user], _cross`; the test derives the real `internal/<pkg>` names from the render and requires each in the enum.
- Go never emits test-writer or the test-author skill (R1), even with `testing: 'STANDARD'`: dev writes `*_test.go`. Go text must not name that agent, nor npm/Express/TypeScript/Vitest; the `node .beaver/scripts/*.mjs` commands stay and say they need Node.
- `auth: 'NOT_USING'`: no file may contain `jwt` (case-insensitive); guard every JWT mention behind `hasAuth`.
