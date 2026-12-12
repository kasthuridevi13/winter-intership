import { ApiError } from '../utils/ApiError.js';
import { ACCESS_COOKIE, verifyAccess } from '../utils/tokens.js';

export function requireAuth(req, _res, next) {
  const header = req.get('authorization');
  const token = req.cookies?.[ACCESS_COOKIE] || (header?.startsWith('Bearer ') ? header.slice(7) : null);
  if (!token) return next(new ApiError(401, 'Authentication required', 'UNAUTHENTICATED'));
  try {
    const payload = verifyAccess(token);
    req.user = { id: payload.sub, role: payload.role };
    return next();
  } catch (err) {
    const expired = err?.name === 'TokenExpiredError';
    return next(new ApiError(401, expired ? 'Session expired' : 'Invalid session', expired ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN'));
  }
}

export const requireRole = (role) => (req, _res, next) =>
  req.user?.role === role ? next() : next(new ApiError(403, 'Forbidden', 'FORBIDDEN'));
