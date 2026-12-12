import mongoose from 'mongoose';
const { Schema, model } = mongoose;
export const User = model('User', new Schema({
  name: String, email: { type: String, unique: true }, password: String,
  role: { type: String, enum: ['citizen', 'officer', 'worker', 'admin'], default: 'citizen' },
  department: { type: Schema.Types.ObjectId, ref: 'Department' },
}, { timestamps: true }));
export const Department = model('Department', new Schema({ name: String, categories: [String] }));
const point = { type: { type: String, enum: ['Point'], default: 'Point' }, coordinates: [Number] }; // [lng, lat]
const complaintSchema = new Schema({
  complaintId: { type: String, unique: true },
  title: String, description: String, address: String,
  category: String, subcategory: String, confidence: Number,
  location: point, image: String,
  department: { type: Schema.Types.ObjectId, ref: 'Department' },
  priorityScore: Number, priority: { type: String, enum: ['Low', 'Medium', 'High', 'Critical'] },
  status: { type: String, enum: ['Submitted', 'Under Review', 'Assigned', 'In Progress', 'Resolved', 'Verified', 'Reopened'], default: 'Submitted' },
  citizen: { type: Schema.Types.ObjectId, ref: 'User' }, anonymous: Boolean,
  worker: { type: Schema.Types.ObjectId, ref: 'User' },
  parent: { type: Schema.Types.ObjectId, ref: 'Complaint' }, duplicateCount: { type: Number, default: 0 },
  resolution: { note: String, afterImage: String, at: Date },
  feedback: { rating: Number, comment: String },
}, { timestamps: true });
complaintSchema.index({ location: '2dsphere' });
export const Complaint = model('Complaint', complaintSchema);
export const AuditLog = model('AuditLog', new Schema({ user: Schema.Types.ObjectId, action: String, complaint: Schema.Types.ObjectId, meta: Object }, { timestamps: true }));
