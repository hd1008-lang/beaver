export const configTsTemplate = (hasAuth: boolean): string => `import 'dotenv/config';

export interface Config {
  port: number;
  dbPath: string;
  corsOrigin: string;
  // Set only inside the Docker fullstack image (STATIC_DIR=/app/web/dist);
  // absent in standalone/dev mode, so app.ts skips serving static files.
  staticDir?: string;
${hasAuth ? '  jwtSecret: string;\n' : ''}}

const requireEnv = (name: string): string => {
  const value = process.env[name];
  if (!value) {
    throw new Error(\`Missing required environment variable: \${name}\`);
  }
  return value;
};

export const loadConfig = (): Config => ({
  port: Number(process.env.PORT ?? 3000),
  dbPath: process.env.DB_PATH ?? './data/db.json',
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  staticDir: process.env.STATIC_DIR,
${hasAuth ? "  jwtSecret: requireEnv('JWT_SECRET'),\n" : ''}});
`;
