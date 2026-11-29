export const BACKEND_MENU_LANGUAGE = {
  go: {
    display: 'Go + Fiber',
    value: 'GO_FIBER',
    description: 'Go + Fiber v2',
    disabled: false,
  },
  node: {
    display: 'Node + Express',
    value: 'NODE_EXPRESS',
    description: 'Node + Express + TypeScript',
    disabled: false,
  },
} as const;

export const BACKEND_MENU_DATABASE = {
  jsonFile: {
    display: 'JSON File',
    value: 'JSON_FILE',
    description: 'File-based JSON store, no external database required',
    disabled: false,
  },
  mysql: {
    display: 'MySQL',
    value: 'MYSQL',
    description: 'Upcoming...',
    disabled: true,
  },
} as const;

export const BACKEND_MENU_AUTH = {
  notUsing: {
    display: 'Not Using',
    value: 'NOT_USING',
    description: 'No authentication',
    disabled: false,
  },
  jwt: {
    display: 'JWT',
    value: 'JWT',
    description: 'JWT-based authentication',
    disabled: false,
  },
} as const;

export const BACKEND_MENU_TESTING = {
  notUsing: {
    display: 'Not Using',
    value: 'NOT_USING',
    description: 'No testing setup',
    disabled: false,
  },
  standard: {
    display: 'Standard',
    value: 'STANDARD',
    description: 'Unit + API testing setup',
    disabled: false,
  },
} as const;

export const BACKEND_MENU_AI = {
  notUsing: {
    display: 'Not Using',
    value: 'NOT_USING',
    description: 'No AI setup',
    disabled: false,
  },
  claude: {
    display: 'Claude (Claude Code)',
    value: 'CLAUDE',
    description: 'AGENTS.md + provider adapters (.claude/, .codex/) + feature docs structure',
    disabled: false,
  },
  codex: {
    display: 'Codex (OpenAI Codex CLI)',
    value: 'CODEX',
    description: 'AGENTS.md + .codex/ agents + feature docs structure',
    disabled: false,
  },
  both: {
    display: 'Both (Claude + Codex)',
    value: 'BOTH',
    description: 'Full dual-provider: .claude/ + .codex/ + feature docs structure',
    disabled: false,
  },
} as const;
