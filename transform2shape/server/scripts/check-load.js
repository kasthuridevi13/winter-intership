// Loads every module without connecting to MongoDB - quick sanity check:  npm run check
process.env.MONGO_URI ||= 'mongodb://127.0.0.1:27017/t2s-check';
process.env.JWT_ACCESS_SECRET ||= 'x'.repeat(40);
process.env.JWT_REFRESH_SECRET ||= 'y'.repeat(40);
process.env.ENCRYPTION_KEY ||= 'ab'.repeat(32);
process.env.AI_SERVICE_KEY ||= 'z'.repeat(20);
process.env.NODE_ENV = 'test';

const { createApp } = await import('../src/app.js');
const app = createApp();
console.log('✅ All server modules loaded. Express app created:', typeof app === 'function');
