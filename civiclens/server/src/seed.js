import 'dotenv/config'; import mongoose from 'mongoose'; import bcrypt from 'bcryptjs';
import { User, Department, Complaint } from './models.js';
await mongoose.connect(process.env.MONGO_URI);
await Promise.all([User.deleteMany({}), Department.deleteMany({}), Complaint.deleteMany({})]);
const D = Object.fromEntries(await Promise.all([
  ['Roads Department', 'Roads'], ['Sanitation Department', 'Sanitation'], ['Water Supply Department', 'Water Supply'],
  ['Drainage Department', 'Drainage'], ['Electrical Department', 'Electrical'],
].map(async ([name, c]) => [c, await Department.create({ name, categories: [c] })])));
const pw = await bcrypt.hash('password123', 10);
await User.create([
  { name: 'Admin', email: 'admin@civic.test', password: pw, role: 'admin' },
  { name: 'Roads Officer', email: 'officer@civic.test', password: pw, role: 'officer', department: D.Roads._id },
  { name: 'Roads Worker', email: 'worker@civic.test', password: pw, role: 'worker', department: D.Roads._id },
  { name: 'Asha Citizen', email: 'citizen@civic.test', password: pw, role: 'citizen' },
]);
console.log('Seeded. Password: password123'); process.exit(0);
