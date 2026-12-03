import mongoose from 'mongoose';

import {
    createStudent,
    findStudents,
    findOneStudent,
    findStudentById,
    updateStudent,
    deleteStudent
} from './Studentschema.js';

async function main() {
    try {
        // Connect to MongoDB
        await mongoose.connect('mongodb://127.0.0.1:27017/college');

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