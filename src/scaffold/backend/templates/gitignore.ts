import { BackendCore } from '@src/types';

// The .env exclusion is unconditional (mirrors the rationale at
// src/scaffold/react-vite/templates/gitignore.ts, security-hardening spec). The
// users file (password hashes) exists only with auth, so its line is cart-driven.
// `*.tmp` covers the JSON store's atomic-write temp files (Node: <file>.<pid>.tmp,
// Go: os.CreateTemp name ending .tmp).
// Go binaries are ignored with ANCHORED patterns: a bare `server` would also ignore
// the cmd/server/ source directory.
export const backendGitignoreTemplate = (hasAuth: boolean, language: BackendCore['language']): string => {
  const buildSection =
    language === 'GO_FIBER'
      ? `# Build output
/server
/server.exe
/bin/
`
      : `# Dependencies
node_modules/

# Build output
dist/
`;

  const logs =
    language === 'GO_FIBER'
      ? `# Logs
*.log
`
      : `# Logs
*.log
npm-debug.log*
`;

  return `${buildSection}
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

${logs}
# Guard-script audit log (local-only noise, not team-shared)
.agents/audit.log
`;
};
