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
const CLIENT_ERRORS: Record<number, { code: string; message: string }> = {
  400: { code: 'BAD_REQUEST', message: 'Malformed request' },
  413: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body too large' },
  415: { code: 'UNSUPPORTED_MEDIA_TYPE', message: 'Unsupported media type' },
};

// http-errors-style errors (malformed JSON, body too large, bad percent-encoding)
// carry a numeric 4xx status. They are the client's fault, so answer with that
// status and a fixed message — never err.message or a stack.
const clientErrorStatus = (err: unknown): number | null => {
  const status = (err as { status?: unknown } | null)?.status;
  return typeof status === 'number' && Number.isInteger(status) && status >= 400 && status < 500
    ? status
    : null;
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message } });
    return;
  }
  const status = clientErrorStatus(err);
  if (status !== null) {
    res.status(status).json({ error: CLIENT_ERRORS[status] ?? { code: 'BAD_REQUEST', message: 'Bad request' } });
    return;
  }
  console.error(err);
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } });
};
`;
