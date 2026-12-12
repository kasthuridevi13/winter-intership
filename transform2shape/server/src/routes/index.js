import { Router } from 'express';
import * as auth from '../controllers/auth.controller.js';
import * as models from '../controllers/model.controller.js';
import * as printers from '../controllers/printer.controller.js';
import * as share from '../controllers/share.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { authLimiter, createLimiter } from '../middleware/security.js';
import { uploadImages } from '../middleware/upload.js';
import * as ai from '../services/ai.service.js';
import { queueSize } from '../services/pipeline.service.js';
import { asyncHandler } from '../utils/ApiError.js';

const r = Router();

// ---- health (public)
r.get(
  '/health',
  asyncHandler(async (_req, res) => {
    let aiStatus = { status: 'unreachable' };
    try {
      aiStatus = await ai.health();
    } catch {
      /* leave unreachable */
    }
    res.json({ success: true, api: 'ok', queue: queueSize(), ai: aiStatus });
  }),
);

// ---- auth
r.post('/auth/register', authLimiter, auth.register);
r.post('/auth/login', authLimiter, auth.login);
r.post('/auth/refresh', authLimiter, auth.refresh);
r.post('/auth/logout', auth.logout);
r.post('/auth/logout-all', requireAuth, auth.logoutAll);
r.get('/auth/me', requireAuth, auth.me);
r.patch('/auth/profile', requireAuth, auth.updateProfile);
r.post('/auth/change-password', authLimiter, requireAuth, auth.changePassword);

// ---- public share links
r.get('/share/:token', share.getShared);
r.get('/share/:token/files/:format', share.getSharedFile);
r.get('/share/:token/source', share.getSharedSource);

// ---- everything below needs a session
r.use(requireAuth);

r.get('/stats', models.stats);

r.get('/models', models.list);
r.post('/models', createLimiter, uploadImages, models.createFromImages);
r.post('/models/text', createLimiter, models.createFromText);
r.get('/models/:id', models.getOne);
r.patch('/models/:id', models.patch);
r.delete('/models/:id', models.remove);
r.get('/models/:id/files/:format', models.getFile);
r.get('/models/:id/source/:index', models.getSource);
r.post('/models/:id/print-settings', models.updatePrintSettings);
r.post('/models/:id/share/rotate', models.rotateShareToken);
r.post('/models/:id/print', models.sendToPrint);

r.get('/printers', printers.list);
r.post('/printers', printers.create);
r.post('/printers/:id/test', printers.test);
r.delete('/printers/:id', printers.remove);

export default r;
