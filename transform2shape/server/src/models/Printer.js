import mongoose from 'mongoose';

const printerSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    type: { type: String, enum: ['octoprint', 'moonraker'], required: true },
    baseUrl: { type: String, required: true, trim: true, maxlength: 300 },
    apiKeyEnc: { type: String, default: '' }, // AES-256-GCM encrypted
  },
  { timestamps: true },
);

printerSchema.methods.toPublic = function toPublic() {
  return {
    id: this._id,
    name: this.name,
    type: this.type,
    baseUrl: this.baseUrl,
    hasApiKey: Boolean(this.apiKeyEnc),
    createdAt: this.createdAt,
  };
};

export const Printer = mongoose.model('Printer', printerSchema);
