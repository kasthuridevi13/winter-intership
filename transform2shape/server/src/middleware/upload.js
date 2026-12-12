import multer from 'multer';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

const ALLOWED_MIME = new Set(['image/png', 'image/jpeg', 'image/jpg']);

export const uploadImages = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxUploadBytes, files: 4, fields: 20, fieldSize: 10 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME.has(file.mimetype)) return cb(new ApiError(400, 'Only PNG and JPG images are allowed', 'BAD_FILE_TYPE'));
    return cb(null, true);
  },
}).array('images', 4);

/** Verify magic bytes so a renamed .exe/.svg/.html cannot pass as an image. Returns 'png' | 'jpg'. */
export function sniffImage(buf) {
  if (buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  return null;
}
