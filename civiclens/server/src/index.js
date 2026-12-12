import 'dotenv/config';
import express from 'express'; import cors from 'cors'; import http from 'http'; import path from 'path'; import fs from 'fs';
import mongoose from 'mongoose'; import jwt from 'jsonwebtoken'; import bcrypt from 'bcryptjs'; import multer from 'multer';
import { Server } from 'socket.io';
import { User, Department, Complaint, AuditLog } from './models.js';
import { classify, similarity, priority } from './ai.js';

fs.mkdirSync('uploads', { recursive: true });
const upload = multer({ dest: 'uploads/', limits: { fileSize: 8e6 } });
const app = express(); const server = http.createServer(app);
const io = new Server(server, { cors: { origin: process.env.CLIENT_URL } });
app.use(cors({ origin: process.env.CLIENT_URL })); app.use(express.json()); app.use('/uploads', express.static('uploads'));
io.on('connection', s => s.on('watch', id => s.join(id)));

const sign = u => jwt.sign({ id: u._id, role: u.role }, process.env.JWT_SECRET, { expiresIn: '7d' });
const auth = (...roles) => async (req, res, next) => {
  try {
    const { id } = jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), process.env.JWT_SECRET);
    req.user = await User.findById(id); if (!req.user) throw 0;
    if (roles.length && !roles.includes(req.user.role)) return res.status(403).json({ error: 'Forbidden' });
    next();
  } catch { res.status(401).json({ error: 'Unauthorized' }); }
};
const wrap = fn => (req, res) => fn(req, res).catch(e => res.status(500).json({ error: e.message }));
const audit = (u, action, c, meta) => AuditLog.create({ user: u._id, action, complaint: c, meta });

app.post('/api/auth/register', wrap(async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || (password || '').length < 6) return res.status(400).json({ error: 'Name, email and a 6+ character password are required' });
  if (await User.findOne({ email })) return res.status(409).json({ error: 'Email already registered' });
  const u = await User.create({ name, email, password: await bcrypt.hash(password, 10), role: 'citizen' });
  res.json({ token: sign(u), user: { name, email, role: u.role } });
}));
app.post('/api/auth/login', wrap(async (req, res) => {
  const u = await User.findOne({ email: req.body.email });
  if (!u || !(await bcrypt.compare(req.body.password || '', u.password))) return res.status(401).json({ error: 'Wrong email or password' });
  res.json({ token: sign(u), user: { name: u.name, email: u.email, role: u.role } });
}));

// Submit complaint: classify -> duplicate check -> department -> priority
app.post('/api/complaints', auth('citizen'), upload.single('image'), wrap(async (req, res) => {
  const { title, description, address, lat, lng, anonymous } = req.body;
  if (!title || !description || !lat || !lng) return res.status(400).json({ error: 'Title, description and location are required' });
  const text = `${title}. ${description}`;
  const ai = await classify(text);
  const coords = [Number(lng), Number(lat)];
  const nearby = await Complaint.find({ parent: null, category: ai.category, status: { $nin: ['Verified'] },
    location: { $near: { $geometry: { type: 'Point', coordinates: coords }, $maxDistance: 100 } } }).limit(10);
  const dup = nearby.find(c => similarity(text, `${c.title}. ${c.description}`) > 0.2) || null;
  const dept = await Department.findOne({ categories: ai.category });
  const pr = priority({ text, category: ai.category, duplicates: dup ? dup.duplicateCount + 1 : 0 });
  const c = await Complaint.create({
    complaintId: 'CL-' + Date.now().toString(36).toUpperCase(), title, description, address,
    ...ai, location: { type: 'Point', coordinates: coords }, image: req.file && `/uploads/${req.file.filename}`,
    department: dept?._id, priorityScore: pr.score, priority: pr.level, citizen: req.user._id, anonymous: anonymous === 'true', parent: dup?._id,
  });
  if (dup) { // roll up into the parent issue and raise its priority
    const p = priority({ text: `${dup.title} ${dup.description}`, category: dup.category, duplicates: dup.duplicateCount + 1 });
    await Complaint.findByIdAndUpdate(dup._id, { $inc: { duplicateCount: 1 }, priorityScore: p.score, priority: p.level });
  }
  await audit(req.user, 'complaint.create', c._id, { duplicateOf: dup?.complaintId });
  res.json({ complaint: c, duplicateOf: dup?.complaintId || null });
}));

app.get('/api/complaints', auth(), wrap(async (req, res) => {
  const q = {};
  if (req.user.role === 'citizen') q.citizen = req.user._id;
  if (req.user.role === 'officer') q.department = req.user.department;
  if (req.user.role === 'worker') q.worker = req.user._id;
  if (req.query.status) q.status = req.query.status;
  res.json(await Complaint.find(q).populate('department', 'name').populate('worker', 'name').sort({ priorityScore: -1, createdAt: -1 }).limit(200));
}));
app.get('/api/complaints/nearby', auth(), wrap(async (req, res) => {
  const { lat, lng } = req.query;
  res.json(await Complaint.find({ parent: null, location: { $near: { $geometry: { type: 'Point', coordinates: [+lng, +lat] }, $maxDistance: 2000 } } }).select('title category status priority location complaintId').limit(50));
}));
app.get('/api/complaints/:id', auth(), wrap(async (req, res) => {
  const c = await Complaint.findById(req.params.id).populate('department', 'name').populate('worker', 'name');
  c ? res.json(c) : res.status(404).json({ error: 'Not found' });
}));

const FLOW = { 'Submitted': ['Under Review'], 'Under Review': ['Assigned'], 'Assigned': ['In Progress'], 'In Progress': ['Resolved'], 'Reopened': ['Under Review'] };
app.patch('/api/complaints/:id/status', auth('officer', 'worker', 'admin'), upload.single('afterImage'), wrap(async (req, res) => {
  const c = await Complaint.findById(req.params.id); if (!c) return res.status(404).json({ error: 'Not found' });
  const { status, workerId, note, department } = req.body;
  if (req.user.role === 'officer' && String(c.department) !== String(req.user.department)) return res.status(403).json({ error: 'Not your department' });
  if (req.user.role !== 'admin' && !FLOW[c.status]?.includes(status)) return res.status(400).json({ error: `Cannot move from ${c.status} to ${status}` });
  if (status === 'Assigned') { if (!workerId) return res.status(400).json({ error: 'workerId required' }); c.worker = workerId; }
  if (status === 'Resolved') { if (!req.file) return res.status(400).json({ error: 'Upload after-photo as resolution evidence' }); c.resolution = { note, afterImage: `/uploads/${req.file.filename}`, at: new Date() }; }
  if (department && req.user.role !== 'worker') c.department = department; // officer override
  c.status = status; await c.save();
  await audit(req.user, 'complaint.status', c._id, { status });
  io.to(String(c._id)).emit('status', { id: c._id, status }); io.emit('complaint:update', { id: c._id, status });
  res.json(c);
}));
app.post('/api/complaints/:id/feedback', auth('citizen'), wrap(async (req, res) => {
  const c = await Complaint.findOne({ _id: req.params.id, citizen: req.user._id, status: 'Resolved' });
  if (!c) return res.status(400).json({ error: 'Only your resolved complaints can be reviewed' });
  const { rating, comment, reopen } = req.body;
  c.feedback = { rating, comment }; c.status = reopen ? 'Reopened' : 'Verified'; await c.save();
  io.to(String(c._id)).emit('status', { id: c._id, status: c.status }); res.json(c);
}));

app.get('/api/users/workers', auth('officer', 'admin'), wrap(async (req, res) => res.json(await User.find({ role: 'worker', ...(req.user.role === 'officer' && { department: req.user.department }) }).select('name'))));
app.get('/api/departments', auth(), wrap(async (_, res) => res.json(await Department.find())));
app.get('/api/analytics', auth('admin', 'officer'), wrap(async (req, res) => {
  const match = req.user.role === 'officer' ? { department: req.user.department } : {};
  const [byStatus, byCategory, byDept, avg, points] = await Promise.all([
    Complaint.aggregate([{ $match: match }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
    Complaint.aggregate([{ $match: match }, { $group: { _id: '$category', n: { $sum: 1 } } }]),
    Complaint.aggregate([{ $match: match }, { $group: { _id: '$department', n: { $sum: 1 } } }, { $lookup: { from: 'departments', localField: '_id', foreignField: '_id', as: 'd' } }]),
    Complaint.aggregate([{ $match: { ...match, 'resolution.at': { $exists: true } } }, { $group: { _id: null, ms: { $avg: { $subtract: ['$resolution.at', '$createdAt'] } } } }]),
    Complaint.find({ ...match, status: { $ne: 'Verified' } }).select('location category priority duplicateCount title').limit(500),
  ]);
  res.json({ total: byStatus.reduce((a, b) => a + b.n, 0), byStatus, byCategory, byDept: byDept.map(d => ({ name: d.d[0]?.name || 'Unassigned', n: d.n })), avgResolutionHours: avg[0] ? +(avg[0].ms / 36e5).toFixed(1) : null, points });
}));

await mongoose.connect(process.env.MONGO_URI);
server.listen(process.env.PORT || 5000, () => console.log('CivicLens API on', process.env.PORT || 5000));
