import { BackendCore } from '@src/types';
import { GO_SECRET_OPENSSL, GO_SECRET_POWERSHELL } from './secret-instructions';

// Carries exactly the typed env vars read by the config loader (Node: src/config.ts,
// Go: internal/config). Docker compose-level vars (APP_PORT, HOST_UID, HOST_GID) are a
// separate root-level concern (Fullstack root .env.example, Phase 07) — not duplicated here.
// The secret ships EMPTY on purpose: a shipped default would be a known secret,
// so config rejects an empty value until the user generates their own.
// Go listens on 8080 (compose's env_file injects this file, so PORT must match the
// 8282:8080 mapping); Node keeps 3000.
export const envExampleTemplate = (hasAuth: boolean, language: BackendCore['language']): string => {
  if (language === 'GO_FIBER') {
    return `PORT=8080
DB_PATH=./data/db.json
CORS_ORIGIN=http://localhost:5173
${hasAuth
  ? `
# Required, at least 32 random characters. Generate one with:
#   ${GO_SECRET_OPENSSL}
# or, on Windows PowerShell 5.1+:
#   ${GO_SECRET_POWERSHELL}
JWT_SECRET=
`
  : ''}`;
  }

  return `PORT=3000
DB_PATH=./data/db.json
CORS_ORIGIN=http://localhost:5173
${hasAuth
  ? `
# Required, at least 32 random characters. Generate one with:
#   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
JWT_SECRET=
`
  : ''}`;
};
