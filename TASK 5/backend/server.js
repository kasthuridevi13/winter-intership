import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import userRoutes from './routes/UserRoute.js';
import aiRoutes from './routes/temp.js';
import cors from 'cors';
import logger from './Middleware/logger.js';
import checkRole from './Middleware/checkRole.js';

const app = express();
const PORT = process.env.PORT || 5000;

app.use(express.json());
app.use(cors());
app.get('/', (_request, response) => {
    response.json({
        message: 'User API is running',
        endpoints: ['/api/user', '/api/users', '/api/ai'],
    });
});
app.use(['/api/user', '/api/users'], userRoutes);
app.use('/api/ai', aiRoutes);

async function startServer() {
    const mongoUrl = process.env.MONGODB_URL;
    if (!mongoUrl) {
        throw new Error('MONGODB_URL environment variable is required');
    }

    await mongoose.connect(mongoUrl);
    console.log('Connected to MongoDB');

    app.listen(PORT, () => {
        console.log(`Server is running on http://localhost:${PORT}`);
    });
}

startServer().catch((error) => {
    console.error('Failed to start server:', error);
    process.exitCode = 1;
});

app.use(express.json());
const middleware = (req, res, next) => {

    console.log("URL METHOD", req.url);
    console.log("URL :", req.originalUrl);
    next();
}
app.use(middleware);
app.use(logger);
app.use(checkRole);
app.use("/api/ai", aiRoutes);
