// Carries exactly the typed env vars read by src/config.ts (loadConfig). Docker
// compose-level vars (APP_PORT, HOST_UID, HOST_GID) are a separate root-level
// concern (Fullstack root .env.example, Phase 07) — not duplicated here.
// The secret ships EMPTY on purpose: a shipped default would be a known secret,
// so config rejects an empty value until the user generates their own.
export const envExampleTemplate = (hasAuth: boolean): string =>
  `PORT=3000
DB_PATH=./data/db.json
CORS_ORIGIN=http://localhost:5173
${hasAuth
  ? `
# Required, at least 32 random characters. Generate one with:
#   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
JWT_SECRET=
`
  : ''}`;
