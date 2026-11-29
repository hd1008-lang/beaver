// Static, no cart-conditional sections — mirrors the rationale at
// src/scaffold/react-vite/templates/gitignore.ts (security-hardening spec):
// .env exclusion applies unconditionally, regardless of project configuration.
export const backendGitignoreTemplate = (): string =>
  `# Dependencies
node_modules/

# Build output
dist/

# Environment variables
.env
.env.local
.env.*.local
!.env.example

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
