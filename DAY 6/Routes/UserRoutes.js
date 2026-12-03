import mongoose from 'mongoose';
import dotenv from 'dotenv';

import {
    createStudent,
    findStudents,
    findOneStudent,
    findStudentById,
    updateStudent,
    deleteStudent
} from './Studentschema.js';

dotenv.config();

async function main() {
    try {
        // Connect to MongoDB using .env
        await mongoose.connect(process.env.MONGO_URI);

        console.log("MongoDB Connected");

        // CREATE
        await createStudent();

        // FIND ALL
        await findStudents();

        // FIND ONE
        await findOneStudent();

    } catch (error) {
        console.log(error);
    } finally {
        await mongoose.disconnect();
    }
}

main();