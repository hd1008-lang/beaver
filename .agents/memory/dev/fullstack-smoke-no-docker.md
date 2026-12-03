---
name: fullstack-smoke-no-docker
description: Smoke-test a fullstack fixture without Docker via STATIC_DIR; copy BOTH .env.example files for compose; assert indexes > -1 in order tests.
type: gotcha
keywords: [fullstack, smoke, static-dir, docker, env-file, tests]
updated: 2026-12-03
---
- Compose in fullstack mode reads `./server/.env` (spec: fullstack.spec.en.md), so JWT_SECRET goes there; users copy both `.env.example` files.
- Without Docker: build the server and run it with `STATIC_DIR=<proj>/web/dist`, `DB_PATH` on a temp copy of `data/db.json`, then hit `/health`, `/api/notes`, `/` and a deep SPA path.
- Tests asserting "line A before line B" must also assert both indexes are `> -1`: `findIndex` -1 passes `toBeLessThan` vacuously (a mutation exposed it).
