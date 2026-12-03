import express from 'express';
import mongoose from 'mongoose';
import dotenv from 'dotenv';

import UserRoutes from './Routes/UserRoutes.js';
import router from './Routes/UserRoutes.js';

dotenv.config();

const app = express();

// Middleware
app.use(express.json());

// Home Route
app.get('/', (req, res) => {
    res.send('User Management API is Running');
});

// User Routes
app.use('/api/users', UserRoutes);

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI)
    .then(() => {
        console.log('MongoDB Connected Successfully');
    })
    .catch((error) => {
        console.log('MongoDB Connection Error:', error.message);
    });

// Start Server
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
export default router;