import 'dotenv/config';
import path from 'node:path';
import { z } from 'zod';

const bool = (def) =>
  z
    .string()
    .optional()
    .transform((v) => (v === undefined || v === '' ? def : ['1', 'true', 'yes', 'on'].includes(v.toLowerCase())));

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(5000),
  MONGO_URI: z.string().min(1, 'MONGO_URI is required'),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 chars'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 chars'),
  ENCRYPTION_KEY: z.string().regex(/^[0-9a-fA-F]{64}$/, 'ENCRYPTION_KEY must be 64 hex chars (32 bytes)'),
  AI_SERVICE_URL: z.string().url().default('http://localhost:8000'),
  AI_SERVICE_KEY: z.string().min(16, 'AI_SERVICE_KEY must be at least 16 chars'),
  AI_TIMEOUT_MS: z.coerce.number().default(600000),
  MAX_UPLOAD_MB: z.coerce.number().default(10),
  COOKIE_SAMESITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  COOKIE_SECURE: bool(undefined),
  TRUST_PROXY: z.coerce.number().default(0),
  ALLOW_PRIVATE_PRINTER_HOSTS: bool(undefined),
  STORAGE_DIR: z.string().default('./storage'),
  JOB_CONCURRENCY: z.coerce.number().default(2),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('\n❌ Invalid environment configuration:');
  for (const issue of parsed.error.issues) console.error(`   - ${issue.path.join('.')}: ${issue.message}`);
  console.error('\n   Run `node scripts/setup-env.mjs` from the project root to generate a working .env\n');
  process.exit(1);
}

const e = parsed.data;
const isProd = e.NODE_ENV === 'production';

export const env = {
  ...e,
  isProd,
  clientOrigins: e.CLIENT_URL.split(',').map((s) => s.trim()).filter(Boolean),
  cookieSecure: e.COOKIE_SECURE ?? (isProd || e.COOKIE_SAMESITE === 'none'),
  allowPrivatePrinters: e.ALLOW_PRIVATE_PRINTER_HOSTS ?? !isProd,
  storageDir: path.resolve(e.STORAGE_DIR),
  maxUploadBytes: e.MAX_UPLOAD_MB * 1024 * 1024,
};
