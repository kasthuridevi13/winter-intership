import fs from 'node:fs/promises';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

const base = env.AI_SERVICE_URL.replace(/\/$/, '');
const headers = { 'x-api-key': env.AI_SERVICE_KEY };

async function call(path, init = {}, timeoutMs = env.AI_TIMEOUT_MS) {
  let res;
  try {
    res = await fetch(`${base}${path}`, {
      ...init,
      headers: { ...headers, ...(init.headers || {}) },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    const timeout = err?.name === 'TimeoutError';
    throw new ApiError(
      timeout ? 504 : 503,
      timeout ? 'The AI engine took too long to respond' : 'The AI engine is unreachable. Is the Python service running?',
      'AI_UNAVAILABLE',
    );
  }
  if (!res.ok) {
    let detail = `AI engine error (${res.status})`;
    try {
      const body = await res.json();
      detail = typeof body.detail === 'string' ? body.detail : JSON.stringify(body.detail);
    } catch {
      /* ignore */
    }
    throw new ApiError(502, detail, 'AI_ERROR');
  }
  return res;
}

const mimeFor = (name) => (name.endsWith('.png') ? 'image/png' : 'image/jpeg');

function imagesForm(images) {
  const fd = new FormData();
  images.forEach(({ buffer, name }) => fd.append('images', new Blob([buffer], { type: mimeFor(name) }), name));
  return fd;
}

export async function health() {
  const res = await call('/health', {}, 5000);
  return res.json();
}

export async function detect(images, hint = '') {
  const fd = imagesForm(images.slice(0, 1));
  fd.append('hint', hint);
  return (await call('/v1/detect', { method: 'POST', body: fd }, 120000)).json();
}

export async function reconstruct(images, { quality, bbox, label, backend = 'auto' }) {
  const fd = imagesForm(images);
  fd.append('quality', quality);
  fd.append('backend', backend);
  fd.append('label', label || 'object');
  if (bbox) fd.append('bbox', bbox.join(','));
  return (await call('/v1/reconstruct', { method: 'POST', body: fd })).json();
}

export async function textTo3d(prompt, quality) {
  const fd = new FormData();
  fd.append('prompt', prompt);
  fd.append('quality', quality);
  return (await call('/v1/text', { method: 'POST', body: fd })).json();
}

const toParams = (label, o, extra = {}) => ({
  label,
  repair: o.repair,
  smooth: o.smooth,
  real_size_cm: o.realSizeCm || null,
  real_size_axis: o.realSizeAxis,
  target_height_mm: o.targetHeightMm || null,
  material: o.material,
  infill_percent: o.infillPercent,
  layer_height_mm: o.layerHeightMm,
  auto_orient: o.autoOrient,
  ...extra,
});

export async function postprocess(jobId, label, options) {
  const res = await call('/v1/postprocess', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ job_id: jobId, ...toParams(label, options) }),
  });
  return res.json();
}

/** Re-run repair/scale/analysis from a stored raw mesh (resize, new material...). */
export async function postprocessUpload(rawFile, label, options) {
  const fd = new FormData();
  fd.append('raw', new Blob([await fs.readFile(rawFile)]), 'raw.ply');
  fd.append('params', JSON.stringify(toParams(label, options)));
  return (await call('/v1/postprocess/upload', { method: 'POST', body: fd })).json();
}

export async function download(jobId, filename) {
  const res = await call(`/v1/files/${jobId}/${filename}`, {}, 120000);
  return Buffer.from(await res.arrayBuffer());
}

export async function slice(jobId, { layerHeight, infillPercent }) {
  const fd = new FormData();
  fd.append('layer_height', String(layerHeight));
  fd.append('infill_percent', String(infillPercent));
  const res = await call(`/v1/slice/${jobId}`, { method: 'POST', body: fd }, 330000);
  return res.json();
}

export async function cleanup(jobId) {
  try {
    await call(`/v1/jobs/${jobId}`, { method: 'DELETE' }, 10000);
  } catch {
    /* best effort */
  }
}
