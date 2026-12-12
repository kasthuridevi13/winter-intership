import fs from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

export const FORMATS = { glb: 'model/gltf-binary', obj: 'text/plain', stl: 'model/stl', gcode: 'text/plain' };

const assertId = (id) => {
  if (!mongoose.isValidObjectId(id)) throw new ApiError(400, 'Invalid id', 'BAD_ID');
  return String(id);
};

export const modelDir = (ownerId, modelId) => path.join(env.storageDir, 'models', assertId(ownerId), assertId(modelId));

export async function ensureDir(dir) {
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

export async function saveSource(ownerId, modelId, index, buffer, ext) {
  const dir = await ensureDir(modelDir(ownerId, modelId));
  const file = path.join(dir, `src-${index}.${ext}`);
  await fs.writeFile(file, buffer);
  return file;
}

export async function listSources(ownerId, modelId) {
  const dir = modelDir(ownerId, modelId);
  try {
    const names = (await fs.readdir(dir)).filter((n) => /^src-\d+\.(png|jpg)$/.test(n)).sort();
    return names.map((n) => path.join(dir, n));
  } catch {
    return [];
  }
}

export async function writeModelFile(ownerId, modelId, name, buffer) {
  if (!/^[a-z0-9_.-]+$/i.test(name)) throw new ApiError(400, 'Bad file name');
  const dir = await ensureDir(modelDir(ownerId, modelId));
  await fs.writeFile(path.join(dir, name), buffer);
}

export async function modelFilePath(ownerId, modelId, format) {
  if (!Object.hasOwn(FORMATS, format)) throw new ApiError(400, 'Unsupported format', 'BAD_FORMAT');
  const file = path.join(modelDir(ownerId, modelId), `model.${format}`);
  try {
    await fs.access(file);
  } catch {
    throw new ApiError(404, 'File not available', 'FILE_MISSING');
  }
  return file;
}

export const rawPath = (ownerId, modelId) => path.join(modelDir(ownerId, modelId), 'raw.ply');

export async function removeModelDir(ownerId, modelId) {
  await fs.rm(modelDir(ownerId, modelId), { recursive: true, force: true });
}
