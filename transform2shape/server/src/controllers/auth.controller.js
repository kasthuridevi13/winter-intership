import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User } from '../models/User.js';
import { ApiError, asyncHandler } from '../utils/ApiError.js';
import { sha256 } from '../utils/crypto.js';
import {
  REFRESH_COOKIE,
  REFRESH_TTL_MS,
  clearAuthCookies,
  setAuthCookies,
  signAccess,
  signRefresh,
  verifyRefresh,
} from '../utils/tokens.js';

const BCRYPT_COST = 12;
const MAX_FAILED = 5;
const LOCK_MS = 15 * 60 * 1000;
const ROTATION_GRACE_MS = 10 * 1000; // tolerate multi-tab refresh races
const DUMMY_HASH = bcrypt.hashSync('timing-equaliser-password', BCRYPT_COST);

const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password is too long')
  .regex(/[a-z]/, 'Password needs a lowercase letter')
  .regex(/[A-Z]/, 'Password needs an uppercase letter')
  .regex(/\d/, 'Password needs a number');

const email = z.string().trim().toLowerCase().email('Enter a valid email').max(254);

const registerSchema = z.object({ name: z.string().trim().min(2, 'Name is too short').max(50), email, password });
const loginSchema = z.object({ email, password: z.string().min(1).max(128) });
const changePasswordSchema = z.object({ currentPassword: z.string().min(1).max(128), newPassword: password });
const profileSchema = z.object({ name: z.string().trim().min(2).max(50) });

async function startSession(user, req, res) {
  const access = signAccess(user);
  const refresh = signRefresh(user);
  const entry = {
    hash: sha256(refresh),
    expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    userAgent: (req.get('user-agent') || '').slice(0, 200),
  };
  await User.updateOne({ _id: user._id }, { $push: { sessions: { $each: [entry], $slice: -5 } } });
  setAuthCookies(res, access, refresh);
}

export const register = asyncHandler(async (req, res) => {
  const body = registerSchema.parse(req.body);
  if (await User.exists({ email: body.email })) throw new ApiError(409, 'An account with this email already exists', 'EMAIL_TAKEN');
  const passwordHash = await bcrypt.hash(body.password, BCRYPT_COST);
  const user = await User.create({ name: body.name, email: body.email, passwordHash, lastLoginAt: new Date() });
  await startSession(user, req, res);
  res.status(201).json({ success: true, user: user.toPublic() });
});

export const login = asyncHandler(async (req, res) => {
  const body = loginSchema.parse(req.body);
  const user = await User.findOne({ email: body.email }).select('+passwordHash');

  if (user?.lockUntil && user.lockUntil > new Date()) {
    const mins = Math.ceil((user.lockUntil - Date.now()) / 60000);
    throw new ApiError(423, `Too many failed attempts. Try again in ${mins} minute(s).`, 'ACCOUNT_LOCKED');
  }

  const ok = await bcrypt.compare(body.password, user?.passwordHash || DUMMY_HASH);
  if (!user || !ok) {
    if (user) {
      const updated = await User.findByIdAndUpdate(user._id, { $inc: { failedLogins: 1 } }, { new: true });
      if (updated.failedLogins >= MAX_FAILED) {
        await User.updateOne({ _id: user._id }, { $set: { lockUntil: new Date(Date.now() + LOCK_MS), failedLogins: 0 } });
      }
    }
    throw new ApiError(401, 'Invalid email or password', 'BAD_CREDENTIALS');
  }

  await User.updateOne({ _id: user._id }, { $set: { failedLogins: 0, lockUntil: null, lastLoginAt: new Date() } });
  await startSession(user, req, res);
  res.json({ success: true, user: user.toPublic() });
});

export const refresh = asyncHandler(async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE];
  if (!token) throw new ApiError(401, 'No refresh token', 'NO_REFRESH');

  let payload;
  try {
    payload = verifyRefresh(token);
  } catch {
    clearAuthCookies(res);
    throw new ApiError(401, 'Session expired, please sign in again', 'REFRESH_INVALID');
  }

  const user = await User.findById(payload.sub).select('+sessions');
  if (!user) {
    clearAuthCookies(res);
    throw new ApiError(401, 'Account not found', 'REFRESH_INVALID');
  }

  const now = new Date();
  const hash = sha256(token);
  const idx = user.sessions.findIndex((s) => s.hash === hash && s.expiresAt > now);
  if (idx === -1) {
    // A correctly-signed token that is not on file => reuse of a rotated/revoked token. Kill every session.
    user.sessions = [];
    await user.save();
    clearAuthCookies(res);
    throw new ApiError(401, 'Session revoked, please sign in again', 'REFRESH_REUSED');
  }

  // rotate: old token survives only for a short grace window
  user.sessions[idx].expiresAt = new Date(Math.min(user.sessions[idx].expiresAt.getTime(), now.getTime() + ROTATION_GRACE_MS));
  user.sessions = user.sessions.filter((s) => s.expiresAt > now);
  await user.save();

  await startSession(user, req, res);
  res.json({ success: true, user: user.toPublic() });
});

export const logout = asyncHandler(async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE];
  if (token) {
    try {
      const { sub } = verifyRefresh(token);
      await User.updateOne({ _id: sub }, { $pull: { sessions: { hash: sha256(token) } } });
    } catch {
      /* already invalid */
    }
  }
  clearAuthCookies(res);
  res.json({ success: true });
});

export const logoutAll = asyncHandler(async (req, res) => {
  await User.updateOne({ _id: req.user.id }, { $set: { sessions: [] } });
  clearAuthCookies(res);
  res.json({ success: true });
});

export const me = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) throw new ApiError(401, 'Account not found', 'UNAUTHENTICATED');
  res.json({ success: true, user: user.toPublic() });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const { name } = profileSchema.parse(req.body);
  const user = await User.findByIdAndUpdate(req.user.id, { name }, { new: true });
  res.json({ success: true, user: user.toPublic() });
});

export const changePassword = asyncHandler(async (req, res) => {
  const body = changePasswordSchema.parse(req.body);
  const user = await User.findById(req.user.id).select('+passwordHash');
  if (!user || !(await bcrypt.compare(body.currentPassword, user.passwordHash))) {
    throw new ApiError(401, 'Current password is incorrect', 'BAD_CREDENTIALS');
  }
  user.passwordHash = await bcrypt.hash(body.newPassword, BCRYPT_COST);
  await user.save();
  await User.updateOne({ _id: user._id }, { $set: { sessions: [] } }); // revoke everywhere
  await startSession(user, req, res);
  res.json({ success: true });
});
