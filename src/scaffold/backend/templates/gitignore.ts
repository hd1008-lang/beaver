// The .env exclusion is unconditional (mirrors the rationale at
// src/scaffold/react-vite/templates/gitignore.ts, security-hardening spec). The
// users file (password hashes) exists only with auth, so its line is cart-driven.
// `*.tmp` covers the JSON store's atomic-write temp files (<file>.<pid>.tmp).
export const backendGitignoreTemplate = (hasAuth: boolean): string =>
  `# Dependencies
node_modules/

# Build output
dist/

# Environment variables
.env
.env.local
.env.*.local
.env.production
.env.staging
!.env.example

# Local data (JSON store temp files${hasAuth ? ', users file with password hashes' : ''})
*.tmp
${hasAuth ? 'data/users.json\n' : ''}
# Editor directories and files
.vscode/*
!.vscode/extensions.json
.idea
.DS_Store

# Logs
*.log
npm-debug.log*

# Guard-script audit log (local-only noise, not team-shared)
.agents/audit.log
`;
