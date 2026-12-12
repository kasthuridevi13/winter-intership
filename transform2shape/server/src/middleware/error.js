import { ZodError } from 'zod';
import multer from 'multer';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

export const notFound = (req, _res, next) => next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`, 'NOT_FOUND'));

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  let status = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'Something went wrong on our side.';
  let details;

  if (err instanceof ApiError) {
    ({ status, code, message, details } = err);
  } else if (err instanceof ZodError) {
    status = 400;
    code = 'VALIDATION_ERROR';
    message = err.issues[0]?.message || 'Invalid input';
    details = err.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
  } else if (err instanceof multer.MulterError) {
    status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    code = err.code;
    message = err.code === 'LIMIT_FILE_SIZE' ? `Image too large (max ${env.MAX_UPLOAD_MB} MB)` : err.message;
  } else if (err?.name === 'CastError' || err?.name === 'ValidationError') {
    status = 400;
    code = 'BAD_REQUEST';
    message = 'Invalid request data';
  } else if (err?.code === 11000) {
    status = 409;
    code = 'DUPLICATE';
    message = 'That value is already in use';
  } else if (err?.message === 'CORS_BLOCKED') {
    status = 403;
    code = 'CORS';
    message = 'Origin not allowed';
  } else if (err?.type === 'entity.parse.failed') {
    status = 400;
    code = 'BAD_JSON';
    message = 'Malformed JSON body';
  }

  if (status >= 500) console.error(`[${req.method} ${req.originalUrl}]`, err);
  res.status(status).json({ success: false, code, message, ...(details ? { details } : {}), ...(env.isProd || status < 500 ? {} : { stack: err?.stack }) });
}
