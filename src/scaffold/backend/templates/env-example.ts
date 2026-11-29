// Carries exactly the typed env vars read by src/config.ts (loadConfig). Docker
// compose-level vars (APP_PORT, HOST_UID, HOST_GID) are a separate root-level
// concern (Fullstack root .env.example, Phase 07) — not duplicated here.
export const envExampleTemplate = (hasAuth: boolean): string =>
  `PORT=3000
DB_PATH=./data/db.json
CORS_ORIGIN=http://localhost:5173
${hasAuth ? 'JWT_SECRET=change-me\n' : ''}`;
