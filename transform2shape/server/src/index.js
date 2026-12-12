import mongoose from 'mongoose';
import fs from 'node:fs/promises';
import { createApp } from './app.js';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';
import { failStaleJobs } from './services/pipeline.service.js';

async function main() {
  await fs.mkdir(env.storageDir, { recursive: true });
  await connectDB();
  await failStaleJobs();

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`🚀 Transform2Shape API on http://localhost:${env.PORT}  (${env.NODE_ENV})`);
    console.log(`   AI engine: ${env.AI_SERVICE_URL}`);
  });
  server.requestTimeout = 0; // long uploads/downloads are fine; individual AI calls have their own timeouts

  const shutdown = async (signal) => {
    console.log(`\n${signal} received, shutting down...`);
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

process.on('unhandledRejection', (err) => console.error('Unhandled rejection:', err));

main().catch((err) => {
  console.error('Fatal startup error:', err.message);
  process.exit(1);
});
