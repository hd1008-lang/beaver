import { FullstackCore } from '@src/types';
import { NextStepLine } from '@src/scaffold/backend/templates/next-steps';
import { GO_SECRET_OPENSSL, GO_SECRET_POWERSHELL } from '@src/scaffold/backend/templates/secret-instructions';

// Printed after a successful scaffold (tones are mapped to colours by the orchestrator).
// Compose needs both env files: the root one feeds variable substitution, server/.env is
// loaded through env_file. The output ends at `docker compose up --build`.
export const fullstackNextSteps = (cart: FullstackCore): NextStepLine[] => {
  const lines: NextStepLine[] = [
    { tone: 'blank', text: '' },
    { tone: 'heading', text: 'Next steps:' },
    { tone: 'command', text: `  cd ${cart.projectName}` },
    { tone: 'command', text: '  cp .env.example .env' },
    { tone: 'command', text: '  cp server/.env.example server/.env' },
  ];

  if (cart.auth === 'JWT') {
    if (cart.language === 'GO_FIBER') {
      lines.push(
        { tone: 'command', text: '  # set JWT_SECRET in server/.env (32+ random characters). Generate one with:' },
        { tone: 'command', text: `  #   ${GO_SECRET_OPENSSL}` },
        { tone: 'command', text: '  # or, on Windows PowerShell 5.1+:' },
        { tone: 'command', text: `  #   ${GO_SECRET_POWERSHELL}` }
      );
    } else {
      lines.push({
        tone: 'command',
        text: '  # set JWT_SECRET in server/.env (32+ random characters, see server/.env.example)',
      });
    }
  }

  lines.push({ tone: 'command', text: '  docker compose up --build' }, { tone: 'blank', text: '' });

  return lines;
};
