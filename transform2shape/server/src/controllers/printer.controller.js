import mongoose from 'mongoose';
import { z } from 'zod';
import { Printer } from '../models/Printer.js';
import { assertSafeUrl, testPrinter } from '../services/printer.service.js';
import { ApiError, asyncHandler } from '../utils/ApiError.js';
import { encrypt } from '../utils/crypto.js';

const createSchema = z.object({
  name: z.string().trim().min(1).max(60),
  type: z.enum(['octoprint', 'moonraker']),
  baseUrl: z.string().trim().url().max(300),
  apiKey: z.string().trim().max(200).optional().default(''),
});

async function owned(req) {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(404, 'Printer not found', 'NOT_FOUND');
  const p = await Printer.findOne({ _id: req.params.id, owner: req.user.id });
  if (!p) throw new ApiError(404, 'Printer not found', 'NOT_FOUND');
  return p;
}

export const list = asyncHandler(async (req, res) => {
  const items = await Printer.find({ owner: req.user.id }).sort({ createdAt: -1 });
  res.json({ success: true, items: items.map((p) => p.toPublic()) });
});

export const create = asyncHandler(async (req, res) => {
  const body = createSchema.parse(req.body);
  await assertSafeUrl(body.baseUrl);
  if ((await Printer.countDocuments({ owner: req.user.id })) >= 10) throw new ApiError(400, 'Printer limit reached (10)', 'LIMIT');
  const printer = await Printer.create({
    owner: req.user.id,
    name: body.name,
    type: body.type,
    baseUrl: body.baseUrl.replace(/\/+$/, ''),
    apiKeyEnc: body.apiKey ? encrypt(body.apiKey) : '',
  });
  res.status(201).json({ success: true, printer: printer.toPublic() });
});

export const test = asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await testPrinter(await owned(req))) });
});

export const remove = asyncHandler(async (req, res) => {
  await (await owned(req)).deleteOne();
  res.json({ success: true });
});
