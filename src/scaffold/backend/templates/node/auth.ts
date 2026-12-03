// Only emitted when cart.auth === 'JWT'. Hand-rolled HS256 JWT + scrypt password
// hashing on top of node:crypto — consistent with the rest of this feature's
// "no unnecessary dependency" stance (no uuid, no testify/cors/logger/recover for
// Go): a JWT/bcrypt library isn't needed for a demo auth flow this small.

export const jwtTsTemplate = (): string =>
  `import { createHmac, timingSafeEqual } from 'node:crypto';

export interface JwtPayload {
  sub: string;
  [key: string]: unknown;
}

const base64url = (input: string): string => Buffer.from(input).toString('base64url');

export const signToken = (payload: JwtPayload, secret: string, expiresInSeconds = 3600): string => {
  const header = { alg: 'HS256', typ: 'JWT' };
  const now = Math.floor(Date.now() / 1000);
  const body = { ...payload, iat: now, exp: now + expiresInSeconds };
  const encodedHeader = base64url(JSON.stringify(header));
  const encodedPayload = base64url(JSON.stringify(body));
  const signature = createHmac('sha256', secret)
    .update(\`\${encodedHeader}.\${encodedPayload}\`)
    .digest('base64url');
  return \`\${encodedHeader}.\${encodedPayload}.\${signature}\`;
};

export const verifyToken = (token: string, secret: string): JwtPayload => {
  const [encodedHeader, encodedPayload, signature] = token.split('.');
  if (!encodedHeader || !encodedPayload || !signature) {
    throw new Error('Malformed token');
  }

  const expectedSignature = createHmac('sha256', secret)
    .update(\`\${encodedHeader}.\${encodedPayload}\`)
    .digest('base64url');

  const actual = Buffer.from(signature);
  const expected = Buffer.from(expectedSignature);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    throw new Error('Invalid signature');
  }

  const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf-8')) as JwtPayload & {
    exp: number;
  };
  if (payload.exp && Math.floor(Date.now() / 1000) > payload.exp) {
    throw new Error('Token expired');
  }
  return payload;
};
`;

export const requireAuthTsTemplate = (): string =>
  `import { RequestHandler } from 'express';
import { HttpError } from '../errors';
import { verifyToken } from '../auth/jwt';

declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

export const requireAuth = (jwtSecret: string): RequestHandler => (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    next(new HttpError(401, 'UNAUTHORIZED', 'Missing bearer token'));
    return;
  }

  try {
    const payload = verifyToken(header.slice('Bearer '.length), jwtSecret);
    req.userId = payload.sub;
    next();
  } catch {
    next(new HttpError(401, 'UNAUTHORIZED', 'Invalid or expired token'));
  }
};
`;

export const userRepositoryTsTemplate = (): string =>
  `export interface User {
  id: string;
  email: string;
  passwordHash: string;
  createdAt: string;
}

export interface UserRepository {
  findByEmail(email: string): Promise<User | null>;
  // Uniqueness is decided atomically inside the store's update: returns null
  // when the email is already registered (the caller maps that to 409).
  create(input: { email: string; passwordHash: string }): Promise<User | null>;
}
`;

export const jsonUserRepositoryTsTemplate = (): string =>
  `import { randomUUID } from 'node:crypto';
import { User, UserRepository } from '../user-repository';
import { JsonStore } from './json-store';

interface UsersSchema {
  users: User[];
}

export class JsonUserRepository implements UserRepository {
  constructor(private readonly store: JsonStore<UsersSchema>) {}

  async findByEmail(email: string): Promise<User | null> {
    const data = await this.store.read();
    return data.users.find((user) => user.email === email) ?? null;
  }

  async create(input: { email: string; passwordHash: string }): Promise<User | null> {
    let created: User | null = null;
    await this.store.update((data) => {
      if (data.users.some((user) => user.email === input.email)) return data;
      created = {
        id: randomUUID(),
        email: input.email,
        passwordHash: input.passwordHash,
        createdAt: new Date().toISOString(),
      };
      return { users: [...data.users, created] };
    });
    return created;
  }
}
`;

export const authRouteTsTemplate = (): string =>
  `import { Router } from 'express';
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { HttpError } from '../errors';
import { UserRepository } from '../repositories/user-repository';
import { signToken } from '../auth/jwt';

const scrypt = promisify(scryptCallback);

const hashPassword = async (password: string): Promise<string> => {
  const salt = randomBytes(16).toString('hex');
  const derived = (await scrypt(password, salt, 64)) as Buffer;
  return \`\${salt}:\${derived.toString('hex')}\`;
};

const verifyPassword = async (password: string, stored: string): Promise<boolean> => {
  const [salt, hashHex] = stored.split(':');
  if (!salt || !hashHex) return false;
  const derived = (await scrypt(password, salt, 64)) as Buffer;
  const storedBuf = Buffer.from(hashHex, 'hex');
  return storedBuf.length === derived.length && timingSafeEqual(storedBuf, derived);
};

// Emails are compared trimmed and lower-cased (register and login alike).
const normalizeEmail = (email: string): string => email.trim().toLowerCase();

const readCredentials = (raw: unknown): { email: string; password: string } => {
  const { email, password } = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  if (typeof email !== 'string' || normalizeEmail(email) === '' || typeof password !== 'string' || password === '') {
    throw new HttpError(400, 'BAD_REQUEST', 'email and password must be non-empty strings');
  }
  return { email: normalizeEmail(email), password };
};

export const createAuthRouter = (users: UserRepository, jwtSecret: string): Router => {
  const router = Router();

  router.post('/register', async (req, res, next) => {
    try {
      const { email, password } = readCredentials(req.body);
      const passwordHash = await hashPassword(password);
      const user = await users.create({ email, passwordHash });
      if (!user) {
        throw new HttpError(409, 'CONFLICT', 'Email already registered');
      }
      const token = signToken({ sub: user.id }, jwtSecret);
      res.status(201).json({ token });
    } catch (err) {
      next(err);
    }
  });

  router.post('/login', async (req, res, next) => {
    try {
      const { email, password } = readCredentials(req.body);
      const user = await users.findByEmail(email);
      if (!user || !(await verifyPassword(password, user.passwordHash))) {
        throw new HttpError(401, 'UNAUTHORIZED', 'Invalid credentials');
      }

      const token = signToken({ sub: user.id }, jwtSecret);
      res.json({ token });
    } catch (err) {
      next(err);
    }
  });

  return router;
};
`;
