import crypto from 'crypto';
import type {NextFunction, Request, Response} from 'express';
import jwt from 'jsonwebtoken';
import {db, toSafeUser, type SafeUser, type UserRecord} from '../db';

export const SESSION_COOKIE_NAME = 'factoryiq_session';

const JWT_SECRET =
  process.env.JWT_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

export interface TokenPayload {
  sub: number;
  email: string;
  role: string;
  iat?: number;
  exp?: number;
}

export interface AuthenticatedRequest extends Request {
  user?: SafeUser;
}

export function signSessionToken(
  user: UserRecord,
  rememberMe: boolean
): string {
  const payload: TokenPayload = {
    sub: user.id,
    email: user.email,
    role: user.role,
  };
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: rememberMe ? '7d' : '8h',
  });
}

function isHttpsRequest(req: Request): boolean {
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string') {
    return proto.split(',')[0].trim() === 'https';
  }
  return req.secure;
}

export function setSessionCookie(
  req: Request,
  res: Response,
  token: string,
  rememberMe: boolean
): void {
  const maxAgeMs = rememberMe ? 7 * 24 * 60 * 60 * 1000 : 8 * 60 * 60 * 1000;
  const maxAgeSec = Math.floor(maxAgeMs / 1000);
  const secure = isHttpsRequest(req);

  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSec}`,
  ];

  if (secure) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }

  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(req: Request, res: Response): void {
  const secure = isHttpsRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
  ];

  if (secure) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }

  res.setHeader('Set-Cookie', parts.join('; '));
}

function getAllowedOrigins(): Set<string> {
  const raw = process.env.ALLOWED_ORIGIN?.trim() || '';
  if (!raw) return new Set();
  const allowed = new Set<string>();
  for (const part of raw.split(',')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    try {
      allowed.add(new URL(trimmed).origin.toLowerCase());
    } catch {
      // Ignore malformed origin entries
    }
  }
  return allowed;
}

export function verifySameOrigin(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const origin = req.headers.origin;
  const xRequestedWith = req.headers['x-requested-with'];

  if (!origin && xRequestedWith === 'XMLHttpRequest') {
    next();
    return;
  }

  if (origin) {
    try {
      const parsedOrigin = new URL(origin);
      const originFull = parsedOrigin.origin.toLowerCase();
      const originHost = parsedOrigin.host.toLowerCase();
      const forwardedHost =
        typeof req.headers['x-forwarded-host'] === 'string'
          ? req.headers['x-forwarded-host'].split(',')[0].trim().toLowerCase()
          : '';
      const host = (req.headers.host || '').toLowerCase();
      const allowedOrigins = getAllowedOrigins();

      if (
        originHost === host ||
        (forwardedHost && originHost === forwardedHost) ||
        allowedOrigins.has(originFull)
      ) {
        next();
        return;
      }
    } catch {
      res.status(403).json({error: 'Invalid request origin.'});
      return;
    }

    res.status(403).json({error: 'Cross-origin request blocked.'});
    return;
  }

  next();
}

export function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const cookieToken = req.cookies?.[SESSION_COOKIE_NAME];
  const authHeader = req.headers.authorization;
  const bearerToken =
    typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : undefined;

  const token = cookieToken || bearerToken;

  if (!token) {
    res.status(401).json({error: 'Authentication required.'});
    return;
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as unknown as TokenPayload;
    const user = db
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(decoded.sub) as UserRecord | undefined;

    if (!user) {
      clearSessionCookie(req, res);
      res.status(401).json({error: 'Session user no longer exists.'});
      return;
    }

    const safeUser = toSafeUser(user);
    if (!safeUser.isActive) {
      clearSessionCookie(req, res);
      res.status(403).json({
        error: 'This account has been deactivated. Contact your administrator.',
      });
      return;
    }

    req.user = safeUser;
    next();
  } catch {
    clearSessionCookie(req, res);
    res.status(401).json({error: 'Invalid or expired session.'});
  }
}

export function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    res.status(401).json({error: 'Authentication required.'});
    return;
  }
  if (req.user.role !== 'Administrator') {
    res.status(403).json({error: 'Administrator access required.'});
    return;
  }
  next();
}

export function requirePermission(permission: string) {
  return (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): void => {
    if (!req.user) {
      res.status(401).json({error: 'Authentication required.'});
      return;
    }
    if (
      req.user.role === 'Administrator' ||
      req.user.permissions.includes(permission)
    ) {
      next();
      return;
    }
    res.status(403).json({
      error: `Access restricted. You do not have permission for the ${permission} module.`,
    });
  };
}
