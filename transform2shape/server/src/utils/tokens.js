import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { env } from '../config/env.js';

export const ACCESS_TTL_MS = 15 * 60 * 1000;
export const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const ACCESS_COOKIE = 't2s_at';
export const REFRESH_COOKIE = 't2s_rt';

export const signAccess = (user) =>
  jwt.sign({ sub: String(user._id), role: user.role }, env.JWT_ACCESS_SECRET, {
    expiresIn: Math.floor(ACCESS_TTL_MS / 1000),
    issuer: 'transform2shape',
    audience: 'access',
  });

export const signRefresh = (user) =>
  jwt.sign({ sub: String(user._id), jti: crypto.randomUUID() }, env.JWT_REFRESH_SECRET, {
    expiresIn: Math.floor(REFRESH_TTL_MS / 1000),
    issuer: 'transform2shape',
    audience: 'refresh',
  });

export const verifyAccess = (token) =>
  jwt.verify(token, env.JWT_ACCESS_SECRET, { issuer: 'transform2shape', audience: 'access' });

export const verifyRefresh = (token) =>
  jwt.verify(token, env.JWT_REFRESH_SECRET, { issuer: 'transform2shape', audience: 'refresh' });

const base = () => ({ httpOnly: true, secure: env.cookieSecure, sameSite: env.COOKIE_SAMESITE });

export function setAuthCookies(res, access, refresh) {
  res.cookie(ACCESS_COOKIE, access, { ...base(), path: '/', maxAge: ACCESS_TTL_MS });
  res.cookie(REFRESH_COOKIE, refresh, { ...base(), path: '/api/auth', maxAge: REFRESH_TTL_MS });
}

export function clearAuthCookies(res) {
  res.clearCookie(ACCESS_COOKIE, { ...base(), path: '/' });
  res.clearCookie(REFRESH_COOKIE, { ...base(), path: '/api/auth' });
}
