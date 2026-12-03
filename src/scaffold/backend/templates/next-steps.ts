import { BackendCore } from '@src/types';
import { GO_SECRET_OPENSSL, GO_SECRET_POWERSHELL } from './secret-instructions';

// Printed after a successful scaffold. Kept as a pure function so a test can read the
// lines; src/scaffold/backend/index.ts maps `tone` to chalk colours:
//   heading -> whiteBright, command -> cyan, hint -> gray, blank -> empty line.
export type NextStepTone = 'blank' | 'heading' | 'command' | 'hint';
export interface NextStepLine {
  tone: NextStepTone;
  text: string;
}

export const backendNextSteps = (cart: BackendCore): NextStepLine[] => {
  const hasAuth = cart.auth === 'JWT';
  const isGo = cart.language === 'GO_FIBER';

  const lines: NextStepLine[] = [
    { tone: 'blank', text: '' },
    { tone: 'heading', text: 'Next steps:' },
    { tone: 'command', text: `  cd ${cart.projectName}` },
    { tone: 'command', text: '  cp .env.example .env' },
  ];

  if (hasAuth) {
    if (isGo) {
      lines.push(
        { tone: 'command', text: '  # set JWT_SECRET in .env (32+ random characters). Generate one with:' },
        { tone: 'command', text: `  #   ${GO_SECRET_OPENSSL}` },
        { tone: 'command', text: '  # or, on Windows PowerShell 5.1+:' },
        { tone: 'command', text: `  #   ${GO_SECRET_POWERSHELL}` }
      );
    } else {
      lines.push({ tone: 'command', text: '  # set JWT_SECRET in .env (32+ random characters, see README)' });
    }
  }

  if (isGo) {
    lines.push({ tone: 'command', text: '  go run ./cmd/server' });
  } else {
    lines.push(
      { tone: 'command', text: '  npm install' },
      { tone: 'command', text: '  npm run dev' }
    );
  }

  lines.push(
    { tone: 'blank', text: '' },
    { tone: 'hint', text: '  Or with Docker (compose reads .env):' },
    { tone: 'hint', text: '    cp .env.example .env   # skip if already done' },
    { tone: 'hint', text: '    docker compose up --build' },
    { tone: 'blank', text: '' }
  );

  return lines;
};
