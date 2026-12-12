import fs from 'node:fs/promises';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Model3D } from '../models/Model3D.js';
import { Printer } from '../models/Printer.js';
import * as ai from '../services/ai.service.js';
import * as pipeline from '../services/pipeline.service.js';
import { sendToPrinter } from '../services/printer.service.js';
import * as storage from '../services/storage.service.js';
import { ApiError, asyncHandler } from '../utils/ApiError.js';
import { randomToken } from '../utils/crypto.js';
import { sniffImage } from '../middleware/upload.js';

const bool = (def) =>
  z.preprocess((v) => (v === 'true' || v === true ? true : v === 'false' || v === false ? false : v), z.boolean().default(def));
const optNum = (min, max) =>
  z.preprocess((v) => (v === '' || v === null || v === undefined ? undefined : v), z.coerce.number().min(min).max(max).optional());

const generationSchema = z.object({
  name: z.string().trim().max(80).optional(),
  hint: z.string().trim().max(60).optional().default(''),
  quality: z.enum(['low', 'medium', 'high']).default('medium'),
  repair: bool(true),
  smooth: bool(false),
  autoOrient: bool(true),
  realSizeCm: optNum(0.1, 10000),
  realSizeAxis: z.enum(['height', 'width']).default('height'),
  material: z.enum(['PLA', 'PETG', 'ABS', 'TPU']).default('PLA'),
  infillPercent: z.preprocess((v) => (v === '' ? undefined : v), z.coerce.number().int().min(5).max(100).default(20)),
  layerHeightMm: z.preprocess((v) => (v === '' ? undefined : v), z.coerce.number().min(0.05).max(0.6).default(0.2)),
});

const textSchema = generationSchema.extend({ prompt: z.string().trim().min(3, 'Describe the object (min 3 chars)').max(300) });

const settingsSchema = z.object({
  material: z.enum(['PLA', 'PETG', 'ABS', 'TPU']).optional(),
  infillPercent: z.number().int().min(5).max(100).optional(),
  layerHeightMm: z.number().min(0.05).max(0.6).optional(),
  targetHeightMm: z.number().min(5).max(3000).nullable().optional(),
  realSizeCm: z.number().min(0.1).max(10000).nullable().optional(),
  realSizeAxis: z.enum(['height', 'width']).optional(),
  autoOrient: z.boolean().optional(),
  repair: z.boolean().optional(),
  smooth: z.boolean().optional(),
});

const patchSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  favorite: z.boolean().optional(),
  isPublic: z.boolean().optional(),
});

const printSchema = z.object({
  printerId: z.string().refine((v) => mongoose.isValidObjectId(v), 'Invalid printer'),
  start: z.boolean().default(false),
  slice: z.boolean().default(false),
});

export const serialize = (m, { owner = true } = {}) => ({
  id: m._id,
  name: m.name,
  mode: m.mode,
  prompt: m.prompt,
  status: m.status,
  stage: m.stage,
  progress: m.progress,
  error: m.error,
  options: m.options,
  sourceCount: m.sourceCount,
  detection: m.detection,
  backend: m.backend,
  notes: m.notes,
  files: m.files,
  mesh: m.mesh,
  repair: m.repair,
  dimensions: m.dimensions,
  orientation: m.orientation,
  printability: m.printability,
  favorite: m.favorite,
  isPublic: m.isPublic,
  ...(owner ? { shareToken: m.shareToken, printHistory: m.printHistory } : {}),
  createdAt: m.createdAt,
  updatedAt: m.updatedAt,
});

async function ownedModel(req) {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(404, 'Model not found', 'NOT_FOUND');
  const model = await Model3D.findOne({ _id: req.params.id, owner: req.user.id });
  if (!model) throw new ApiError(404, 'Model not found', 'NOT_FOUND');
  return model;
}

const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'model';

// ---------------------------------------------------------------- create
export const createFromImages = asyncHandler(async (req, res) => {
  const files = req.files || [];
  if (!files.length) throw new ApiError(400, 'Upload at least one PNG or JPG image', 'NO_FILES');
  const types = files.map((f) => sniffImage(f.buffer));
  if (types.some((t) => !t)) throw new ApiError(400, 'One of the files is not a valid PNG/JPG image', 'BAD_FILE_TYPE');

  const { name, ...options } = generationSchema.parse(req.body);
  const model = await Model3D.create({
    owner: req.user.id,
    name: name || 'Untitled model',
    mode: files.length > 1 ? 'multi' : 'image',
    options,
    sourceCount: files.length,
    status: 'processing',
    stage: 'queued',
  });
  await Promise.all(files.map((f, i) => storage.saveSource(req.user.id, model._id, i, f.buffer, types[i])));
  pipeline.enqueue(model._id);
  res.status(202).json({ success: true, model: serialize(model) });
});

export const createFromText = asyncHandler(async (req, res) => {
  const { prompt, name, ...options } = textSchema.parse(req.body);
  const model = await Model3D.create({
    owner: req.user.id,
    name: name || 'Untitled model',
    mode: 'text',
    prompt,
    options,
    status: 'processing',
    stage: 'queued',
  });
  pipeline.enqueue(model._id);
  res.status(202).json({ success: true, model: serialize(model) });
});

// ---------------------------------------------------------------- read
export const list = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(48, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));
  const filter = { owner: req.user.id };
  if (typeof req.query.q === 'string' && req.query.q.trim()) {
    filter.name = { $regex: req.query.q.trim().slice(0, 40).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  }
  if (['processing', 'completed', 'failed'].includes(req.query.status)) filter.status = req.query.status;
  if (req.query.favorite === 'true') filter.favorite = true;

  const [items, total] = await Promise.all([
    Model3D.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Model3D.countDocuments(filter),
  ]);
  res.json({ success: true, items: items.map((m) => serialize(m)), total, page, pages: Math.max(1, Math.ceil(total / limit)) });
});

export const getOne = asyncHandler(async (req, res) => {
  res.json({ success: true, model: serialize(await ownedModel(req)) });
});

export const getFile = asyncHandler(async (req, res) => {
  const model = await ownedModel(req);
  const format = req.params.format;
  const file = await storage.modelFilePath(model.owner, model._id, format);
  const headers = { 'Content-Type': storage.FORMATS[format], 'Cache-Control': 'private, no-cache', 'X-Content-Type-Options': 'nosniff' };
  if (req.query.download === '1') headers['Content-Disposition'] = `attachment; filename="${slug(model.name)}.${format}"`;
  res.sendFile(file, { headers });
});

export const getSource = asyncHandler(async (req, res) => {
  const model = await ownedModel(req);
  const idx = Number.parseInt(req.params.index, 10);
  const sources = await storage.listSources(model.owner, model._id);
  if (!Number.isInteger(idx) || !sources[idx]) throw new ApiError(404, 'Image not found', 'NOT_FOUND');
  res.sendFile(sources[idx], { headers: { 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff' } });
});

// ---------------------------------------------------------------- update
export const patch = asyncHandler(async (req, res) => {
  const body = patchSchema.parse(req.body);
  const model = await ownedModel(req);
  if (body.name !== undefined) model.name = body.name;
  if (body.favorite !== undefined) model.favorite = body.favorite;
  if (body.isPublic !== undefined) {
    if (body.isPublic && model.status !== 'completed') throw new ApiError(400, 'Only completed models can be shared', 'NOT_READY');
    model.isPublic = body.isPublic;
    if (body.isPublic && !model.shareToken) model.shareToken = randomToken(24);
  }
  await model.save();
  res.json({ success: true, model: serialize(model) });
});

export const rotateShareToken = asyncHandler(async (req, res) => {
  const model = await ownedModel(req);
  model.shareToken = randomToken(24);
  await model.save();
  res.json({ success: true, model: serialize(model) });
});

export const updatePrintSettings = asyncHandler(async (req, res) => {
  const body = settingsSchema.parse(req.body);
  const model = await ownedModel(req);
  if (model.status !== 'completed') throw new ApiError(400, 'Model is not ready yet', 'NOT_READY');

  const patchOptions = { ...body };
  // an explicit manual height wins; a new real-world reference clears it (and vice versa)
  if (body.realSizeCm) patchOptions.targetHeightMm = null;
  if (body.targetHeightMm) patchOptions.realSizeCm = null;
  Object.keys(patchOptions).forEach((k) => patchOptions[k] === undefined && delete patchOptions[k]);

  await pipeline.reprocess(model, patchOptions);
  res.json({ success: true, model: serialize(model) });
});

export const remove = asyncHandler(async (req, res) => {
  const model = await ownedModel(req);
  await storage.removeModelDir(model.owner, model._id);
  await model.deleteOne();
  res.json({ success: true });
});

// ---------------------------------------------------------------- stats
export const stats = asyncHandler(async (req, res) => {
  const [agg] = await Model3D.aggregate([
    { $match: { owner: new mongoose.Types.ObjectId(req.user.id) } },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
        processing: { $sum: { $cond: [{ $eq: ['$status', 'processing'] }, 1, 0] } },
        filamentG: { $sum: { $ifNull: ['$printability.filament_g', 0] } },
        printHours: { $sum: { $ifNull: ['$printability.print_hours', 0] } },
        avgScore: { $avg: '$printability.score' },
      },
    },
  ]);
  res.json({
    success: true,
    stats: {
      total: agg?.total || 0,
      completed: agg?.completed || 0,
      processing: agg?.processing || 0,
      filamentG: Math.round(agg?.filamentG || 0),
      printHours: Math.round((agg?.printHours || 0) * 10) / 10,
      avgScore: Math.round(agg?.avgScore || 0),
    },
  });
});

// ---------------------------------------------------------------- print
export const sendToPrint = asyncHandler(async (req, res) => {
  const body = printSchema.parse(req.body);
  const model = await ownedModel(req);
  if (model.status !== 'completed') throw new ApiError(400, 'Model is not ready yet', 'NOT_READY');
  const printer = await Printer.findOne({ _id: body.printerId, owner: req.user.id });
  if (!printer) throw new ApiError(404, 'Printer not found', 'NOT_FOUND');

  const needsGcode = body.slice || printer.type === 'moonraker';
  let buffer;
  let filename;
  if (needsGcode) {
    const label = model.detection?.label || model.name;
    const result = await ai.postprocessUpload(storage.rawPath(model.owner, model._id), label, model.options);
    try {
      await ai.slice(result.job_id, { layerHeight: model.options.layerHeightMm, infillPercent: model.options.infillPercent });
      buffer = await ai.download(result.job_id, 'model.gcode');
      filename = `${slug(model.name)}.gcode`;
    } catch (err) {
      if (/PRUSA_SLICER_BIN|not configured|501/.test(String(err.message))) {
        throw new ApiError(422, 'G-code slicing is not configured on the AI service (set PRUSA_SLICER_BIN). Upload the STL to OctoPrint instead.', 'SLICER_UNAVAILABLE');
      }
      throw err;
    } finally {
      ai.cleanup(result.job_id);
    }
  } else {
    buffer = await fs.readFile(await storage.modelFilePath(model.owner, model._id, 'stl'));
    filename = `${slug(model.name)}.stl`;
  }

  await sendToPrinter(printer, { buffer, filename, start: body.start && needsGcode });
  model.printHistory.push({ printer: printer.name, filename, started: Boolean(body.start && needsGcode) });
  await model.save();
  res.json({
    success: true,
    message: needsGcode
      ? body.start ? `Sent ${filename} to ${printer.name} and started printing.` : `Uploaded ${filename} to ${printer.name}.`
      : `Uploaded ${filename} to ${printer.name}. Slice it in OctoPrint to start the print.`,
  });
});
