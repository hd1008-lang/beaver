---
name: fullstack-compose-env-and-names
description: Fullstack compose needs root .env plus server/.env; FE workspace name must be lowercased; smoke-test with STATIC_DIR when Docker is absent.
type: gotcha
keywords: [fullstack, compose, env-file, workspace, npm-name, static-dir, docker, smoke]
updated: 2026-12-02
---

- shared docker.ts compose uses `env_file: ./server/.env` in fullstack mode, so users must copy BOTH `.env.example` (APP_PORT/HOST_*) and `server/.env.example`; JWT_SECRET belongs in `server/.env`.
- `toReactViteCart` goes through `npmBaseName` (lowercase, strip leading `._-`): FE package.json `name` is not sanitized by the react-vite template and is a Node workspace name.
- Without Docker, verify by building the server and running it with `STATIC_DIR=<proj>/web/dist`, `DB_PATH` on a temp copy of `data/db.json`, then hit `/health`, `/api/notes`, `/` and a deep SPA path.
- Tests asserting "line A before line B" must also assert both indexes are `> -1` (findIndex -1 passes `toBeLessThan` vacuously; a mutation exposed it).
- Write/Edit are blocked outside the repo, so put throwaway scripts under `test/helpers/` and delete them afterwards.
