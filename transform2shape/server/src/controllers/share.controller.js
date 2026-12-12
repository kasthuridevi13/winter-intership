import { Model3D } from '../models/Model3D.js';
import { User } from '../models/User.js';
import * as storage from '../services/storage.service.js';
import { ApiError, asyncHandler } from '../utils/ApiError.js';

const TOKEN_RE = /^[A-Za-z0-9_-]{20,64}$/;

async function findShared(token) {
  if (!TOKEN_RE.test(token || '')) throw new ApiError(404, 'This share link is not valid', 'NOT_FOUND');
  const model = await Model3D.findOne({ shareToken: token, isPublic: true, status: 'completed' });
  if (!model) throw new ApiError(404, 'This model is private or no longer shared', 'NOT_FOUND');
  return model;
}

export const getShared = asyncHandler(async (req, res) => {
  const m = await findShared(req.params.token);
  const owner = await User.findById(m.owner).select('name');
  res.json({
    success: true,
    model: {
      name: m.name,
      mode: m.mode,
      prompt: m.prompt,
      label: m.detection?.label,
      backend: m.backend,
      mesh: m.mesh,
      dimensions: m.dimensions,
      printability: m.printability && {
        score: m.printability.score,
        grade: m.printability.grade,
        material: m.printability.material,
        filament_g: m.printability.filament_g,
        print_time_label: m.printability.print_time_label,
      },
      files: m.files,
      hasSource: m.sourceCount > 0,
      author: owner?.name || 'A maker',
      createdAt: m.createdAt,
    },
  });
});

export const getSharedFile = asyncHandler(async (req, res) => {
  const m = await findShared(req.params.token);
  const { format } = req.params;
  const file = await storage.modelFilePath(m.owner, m._id, format);
  res.sendFile(file, {
    headers: {
      'Content-Type': storage.FORMATS[format],
      'Cache-Control': 'public, max-age=300',
      'X-Content-Type-Options': 'nosniff',
      ...(req.query.download === '1' ? { 'Content-Disposition': `attachment; filename="shared-model.${format}"` } : {}),
    },
  });
});

export const getSharedSource = asyncHandler(async (req, res) => {
  const m = await findShared(req.params.token);
  const sources = await storage.listSources(m.owner, m._id);
  if (!sources[0]) throw new ApiError(404, 'No image', 'NOT_FOUND');
  res.sendFile(sources[0], { headers: { 'Cache-Control': 'public, max-age=300', 'X-Content-Type-Options': 'nosniff' } });
});
