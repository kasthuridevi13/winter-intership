import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF defence in depth (on top of SameSite cookies + strict CORS):
 *  - state-changing requests must carry the custom header (forces a CORS preflight for cross-site pages)
 *  - if an Origin header is present it must be an allowed client origin
 */
export function csrfGuard(req, _res, next) {
  if (SAFE.has(req.method)) return next();
  const origin = req.get('origin');
  if (origin && !env.clientOrigins.includes(origin)) return next(new ApiError(403, 'Origin not allowed', 'CSRF'));
  if (req.get('x-t2s-client') !== 'web') return next(new ApiError(403, 'Missing client header', 'CSRF'));
  return next();
}

const limiter = (windowMs, max, message) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, _res, next) => next(new ApiError(429, message, 'RATE_LIMITED')),
  });

export const globalLimiter = limiter(15 * 60 * 1000, 600, 'Too many requests, please slow down.');
export const authLimiter = limiter(15 * 60 * 1000, 30, 'Too many authentication attempts. Try again later.');
export const createLimiter = limiter(60 * 60 * 1000, 40, 'Generation limit reached for this hour.');
