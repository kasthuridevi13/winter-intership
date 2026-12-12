import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';
import { Model3D } from '../models/Model3D.js';
import { JobQueue } from '../utils/queue.js';
import * as ai from './ai.service.js';
import * as storage from './storage.service.js';

const queue = new JobQueue(env.JOB_CONCURRENCY);
const DEFAULT_NAME = 'Untitled model';

export const enqueue = (modelId) => queue.push(() => run(String(modelId)));
export const queueSize = () => queue.size;

const titleCase = (s) => String(s || 'Model').replace(/\b\w/g, (c) => c.toUpperCase()).slice(0, 60);

async function setStage(model, stage, progress) {
  model.stage = stage;
  model.progress = progress;
  await model.save();
}

async function persistFiles(model, jobId, result) {
  const owner = String(model.owner);
  const id = String(model._id);
  for (const fmt of Object.keys(result.files)) {
    const buf = await ai.download(jobId, `model.${fmt}`);
    await storage.writeModelFile(owner, id, `model.${fmt}`, buf);
  }
}

function applyResult(model, result) {
  model.files = result.files;
  model.mesh = result.mesh;
  model.repair = result.repair;
  model.dimensions = result.dimensions;
  model.orientation = result.orientation;
  model.printability = result.printability;
}

async function run(modelId) {
  const model = await Model3D.findById(modelId);
  if (!model || model.status !== 'processing') return;
  const owner = String(model.owner);
  const id = String(model._id);
  let jobId = null;

  try {
    let label;
    if (model.mode === 'text') {
      await setStage(model, 'reconstructing', 30);
      const r = await ai.textTo3d(model.prompt, model.options.quality);
      jobId = r.job_id;
      label = r.label;
      model.backend = r.backend;
      model.notes = r.notes || [];
      model.detection = { label, label_source: 'prompt', confidence: 1, method: 'text-to-3d', bbox: null };
    } else {
      const files = await storage.listSources(owner, id);
      if (!files.length) throw new Error('Source images are missing');
      const images = await Promise.all(files.map(async (f) => ({ buffer: await fs.readFile(f), name: path.basename(f) })));

      await setStage(model, 'detecting', 12);
      const det = await ai.detect(images, model.options.hint);
      model.detection = det;
      label = det.label;

      await setStage(model, 'reconstructing', 32);
      const r = await ai.reconstruct(images, { quality: model.options.quality, bbox: det.bbox, label });
      jobId = r.job_id;
      model.backend = r.backend;
      model.notes = r.notes || [];
    }

    // keep the raw mesh so we can resize / change material later without re-running the AI model
    await storage.writeModelFile(owner, id, 'raw.ply', await ai.download(jobId, 'raw.ply'));

    await setStage(model, 'postprocessing', 65);
    const result = await ai.postprocess(jobId, label, model.options);

    await setStage(model, 'saving', 88);
    await persistFiles(model, jobId, result);
    applyResult(model, result);

    if (!model.name || model.name === DEFAULT_NAME) model.name = titleCase(label);
    model.status = 'completed';
    model.stage = 'completed';
    model.progress = 100;
    model.error = '';
    await model.save();
  } catch (err) {
    console.error(`Pipeline failed for ${id}:`, err.message);
    model.status = 'failed';
    model.stage = 'failed';
    model.error = String(err.message || 'Processing failed').slice(0, 300);
    await model.save().catch(() => {});
  } finally {
    if (jobId) ai.cleanup(jobId);
  }
}

/** Re-run repair / scale / print analysis from the stored raw mesh. */
export async function reprocess(model, patch = {}) {
  Object.assign(model.options, patch);
  model.markModified('options');
  const owner = String(model.owner);
  const id = String(model._id);
  const label = model.detection?.label || model.name;
  const result = await ai.postprocessUpload(storage.rawPath(owner, id), label, model.options);
  try {
    await persistFiles(model, result.job_id, result);
    applyResult(model, result);
    await model.save();
  } finally {
    ai.cleanup(result.job_id);
  }
  return model;
}

/** Mark jobs that were interrupted by a server restart as failed. */
export async function failStaleJobs() {
  const cutoff = new Date(Date.now() - 2 * 60 * 1000);
  const res = await Model3D.updateMany(
    { status: 'processing', updatedAt: { $lt: cutoff } },
    { $set: { status: 'failed', stage: 'failed', error: 'Processing was interrupted by a server restart. Please try again.' } },
  );
  if (res.modifiedCount) console.log(`Marked ${res.modifiedCount} stale job(s) as failed`);
}

export { applyResult, persistFiles };
