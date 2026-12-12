import mongoose from 'mongoose';

const { Schema } = mongoose;

const optionsSchema = new Schema(
  {
    hint: { type: String, default: '', maxlength: 60 },
    quality: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    repair: { type: Boolean, default: true },
    smooth: { type: Boolean, default: false },
    autoOrient: { type: Boolean, default: true },
    realSizeCm: { type: Number, default: null },
    realSizeAxis: { type: String, enum: ['height', 'width'], default: 'height' },
    targetHeightMm: { type: Number, default: null },
    material: { type: String, enum: ['PLA', 'PETG', 'ABS', 'TPU'], default: 'PLA' },
    infillPercent: { type: Number, default: 20, min: 5, max: 100 },
    layerHeightMm: { type: Number, default: 0.2, min: 0.05, max: 0.6 },
  },
  { _id: false },
);

const modelSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    mode: { type: String, enum: ['image', 'multi', 'text'], required: true },
    prompt: { type: String, default: '', maxlength: 300 },
    status: { type: String, enum: ['processing', 'completed', 'failed'], default: 'processing', index: true },
    stage: { type: String, default: 'queued' },
    progress: { type: Number, default: 0 },
    error: { type: String, default: '' },
    options: { type: optionsSchema, default: () => ({}) },
    sourceCount: { type: Number, default: 0 },
    detection: { type: Schema.Types.Mixed, default: null },
    backend: { type: String, default: '' },
    notes: { type: [String], default: [] },
    files: { type: Schema.Types.Mixed, default: {} },
    mesh: { type: Schema.Types.Mixed, default: null },
    repair: { type: Schema.Types.Mixed, default: null },
    dimensions: { type: Schema.Types.Mixed, default: null },
    orientation: { type: Schema.Types.Mixed, default: null },
    printability: { type: Schema.Types.Mixed, default: null },
    favorite: { type: Boolean, default: false },
    isPublic: { type: Boolean, default: false },
    shareToken: { type: String, default: undefined, index: { unique: true, sparse: true } },
    printHistory: {
      type: [{ printer: String, filename: String, started: Boolean, at: { type: Date, default: Date.now }, _id: false }],
      default: [],
    },
  },
  { timestamps: true },
);

modelSchema.index({ owner: 1, createdAt: -1 });

export const Model3D = mongoose.model('Model3D', modelSchema);
