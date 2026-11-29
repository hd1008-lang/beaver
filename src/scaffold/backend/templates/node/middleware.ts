export const requestLoggerTsTemplate = (): string =>
  `import { RequestHandler } from 'express';

export const requestLogger: RequestHandler = (req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - start;
    console.log(\`\${req.method} \${req.originalUrl} \${res.statusCode} \${ms}ms\`);
  });
  next();
};
`;

export const notFoundTsTemplate = (): string =>
  `import { RequestHandler } from 'express';
import { HttpError } from '../errors';

export const notFound: RequestHandler = (req, _res, next) => {
  next(new HttpError(404, 'NOT_FOUND', \`Route \${req.method} \${req.originalUrl} not found\`));
};
`;

export const errorHandlerTsTemplate = (): string =>
  `import { ErrorRequestHandler } from 'express';
import { HttpError } from '../errors';

// Error envelope: { error: { code, message } } — every 4xx/5xx response shares
// this shape so clients (and tests) can assert on it uniformly.
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message } });
    return;
  }
  console.error(err);
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } });
};
`;
