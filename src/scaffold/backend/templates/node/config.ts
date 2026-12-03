export const configTsTemplate = (hasAuth: boolean): string => `import 'dotenv/config';

export interface Config {
  port: number;
  dbPath: string;
  corsOrigin: string;
  // Set only inside the Docker fullstack image (STATIC_DIR=/app/web/dist);
  // absent in standalone/dev mode, so app.ts skips serving static files.
  staticDir?: string;
${hasAuth ? '  jwtSecret: string;\n' : ''}}

const parsePort = (raw: string | undefined): number => {
  if (raw === undefined) return 3000;
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(\`PORT must be an integer between 1 and 65535 (got "\${raw}")\`);
  }
  return port;
};
${hasAuth
  ? `
const MIN_JWT_SECRET_LENGTH = 32;

// Rejects missing, empty and short values (which also rules out the old
// "change-me" placeholder). The message never echoes the value.
const requireJwtSecret = (): string => {
  const value = process.env.JWT_SECRET;
  if (!value || value.length < MIN_JWT_SECRET_LENGTH) {
    throw new Error(
      'JWT_SECRET must be set to a random string of at least ' + MIN_JWT_SECRET_LENGTH + ' characters (see .env.example)'
    );
  }
  return value;
};
`
  : ''}
export const loadConfig = (): Config => ({
  port: parsePort(process.env.PORT),
  dbPath: process.env.DB_PATH ?? './data/db.json',
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  staticDir: process.env.STATIC_DIR || undefined,
${hasAuth ? "  jwtSecret: requireJwtSecret(),\n" : ''}});
`;
