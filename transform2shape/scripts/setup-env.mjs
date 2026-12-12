#!/usr/bin/env node
// Generates server/.env, ai-service/.env and client/.env with fresh random secrets (never overwrites existing files).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rnd = (n) => crypto.randomBytes(n).toString('hex');
const aiKey = rnd(24);

function write(rel, fill) {
  const target = path.join(root, rel);
  if (fs.existsSync(target)) return console.log(`• ${rel} already exists - left untouched`);
  let text = fs.readFileSync(`${target}.example`, 'utf8');
  for (const [k, v] of Object.entries(fill)) text = text.replace(new RegExp(`^${k}=.*$`, 'm'), `${k}=${v}`);
  fs.writeFileSync(target, text, { mode: 0o600 });
  console.log(`✓ created ${rel}`);
}

write('server/.env', {
  JWT_ACCESS_SECRET: rnd(48), JWT_REFRESH_SECRET: rnd(48), ENCRYPTION_KEY: rnd(32), AI_SERVICE_KEY: aiKey,
});
write('ai-service/.env', { AI_SERVICE_KEY: aiKey });
write('client/.env', {});
console.log('\nDone. Remember to set MONGO_URI in server/.env if you use MongoDB Atlas.');
