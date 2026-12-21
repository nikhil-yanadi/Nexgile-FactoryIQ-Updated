import bcrypt from 'bcryptjs';
import {Router} from 'express';
import {db, toSafeUser, type UserRecord} from '../db';
import {
  clearSessionCookie,
  requireAuth,
  setSessionCookie,
  signSessionToken,
  verifySameOrigin,
  type AuthenticatedRequest,
} from '../middleware/auth';

const router = Router();
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface AttemptState {
  count: number;
  resetAt: number;
}

const loginAttempts = new Map<string, AttemptState>();
const MAX_ATTEMPTS = 8;
const WINDOW_MS = 15 * 60 * 1000;

function checkThrottle(key: string): boolean {
  const now = Date.now();
  const state = loginAttempts.get(key);
  if (!state || state.resetAt <= now) {
    return true;
  }
  return state.count < MAX_ATTEMPTS;
}

function recordFailure(key: string): void {
  const now = Date.now();
  const state = loginAttempts.get(key);
  if (!state || state.resetAt <= now) {
    loginAttempts.set(key, {count: 1, resetAt: now + WINDOW_MS});
    return;
  }
  state.count += 1;
}

function clearFailures(key: string): void {
  loginAttempts.delete(key);
}

router.post('/login', verifySameOrigin, async (req, res) => {
  const rawEmail = typeof req.body?.email === 'string' ? req.body.email : '';
  const rawPassword =
    typeof req.body?.password === 'string' ? req.body.password : '';
  const rememberMe = Boolean(req.body?.rememberMe);

  const email = rawEmail.trim().toLowerCase();

  if (!email || !EMAIL_REGEX.test(email)) {
    res.status(400).json({error: 'Please enter a valid work email address.'});
    return;
  }

  if (!rawPassword || rawPassword.length < 6) {
    res.status(400).json({error: 'Password must be at least 6 characters.'});
    return;
  }

  const throttleKey = `${req.ip || 'unknown'}:${email}`;
  if (!checkThrottle(throttleKey)) {
    res.status(429).json({
      error: 'Too many failed sign-in attempts. Please wait 15 minutes and try again.',
    });
    return;
  }

  const user = db
    .prepare('SELECT * FROM users WHERE email = ?')
    .get(email) as UserRecord | undefined;

  if (!user) {
    recordFailure(throttleKey);
    res.status(401).json({error: 'Invalid work email or password.'});
    return;
  }

  const matches = await bcrypt.compare(rawPassword, user.password_hash);
  if (!matches) {
    recordFailure(throttleKey);
    res.status(401).json({error: 'Invalid work email or password.'});
    return;
  }

  if (typeof user.is_active === 'number' && user.is_active === 0) {
    res.status(403).json({
      error: 'This account has been deactivated. Contact your administrator.',
    });
    return;
  }

  clearFailures(throttleKey);

  db.prepare(`UPDATE users SET last_login_at = datetime('now') WHERE id = ?`).run(
    user.id
  );
  const refreshedUser = db
    .prepare('SELECT * FROM users WHERE id = ?')
    .get(user.id) as UserRecord;

  const token = signSessionToken(refreshedUser, rememberMe);
  setSessionCookie(req, res, token, rememberMe);

  res.status(200).json({
    user: toSafeUser(refreshedUser),
  });
});

router.post('/logout', verifySameOrigin, (req, res) => {
  clearSessionCookie(req, res);
  res.status(200).json({ok: true});
});

router.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.status(200).json({user: req.user});
});

router.post('/forgot-password', verifySameOrigin, (req, res) => {
  const rawEmail = typeof req.body?.email === 'string' ? req.body.email : '';
  const email = rawEmail.trim().toLowerCase();

  if (!email || !EMAIL_REGEX.test(email)) {
    res.status(400).json({error: 'Please enter a valid work email address.'});
    return;
  }

  db.prepare(
    'INSERT INTO password_reset_requests (email, status) VALUES (?, ?)'
  ).run(email, 'logged_pending_admin');

  res.status(200).json({
    recorded: true,
    emailDeliveryConfigured: false,
    message:
      'Your password reset request has been logged for administrator review. Automated email delivery is not configured in this environment, so no email has been sent.',
  });
});

export default router;
