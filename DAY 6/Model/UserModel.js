import mongoose from 'mongoose';

// 1. Create Schema
const studentSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true
    },
    age: {
        type: Number,
        required: true
    },
    email: {
        type: String,
        required: true
    },
    role: {
        type: String,
        enum: ['student', 'faculty'],
        required: true
    }
});

// 2. Create Model
const Student = mongoose.model('Student', studentSchema);

// 3. CRUD Operations

// CREATE - Insert a new student
const createStudent = async () => {
    const student = await Student.create({
        name: 'Kavi',
        age: 19,
        email: 'kavi@gmail.com',
        role: 'student'
    });
    console.log(student);
};

// FIND - Get all students
const findStudents = async () => {
    const students = await Student.find();
    console.log(students);
};

// FIND ONE - Get one student
const findOneStudent = async () => {
    const student = await Student.findOne({ name: 'Kavi' });
    console.log(student);
};

// FIND BY ID
const findStudentById = async (id) => {
    const student = await Student.findById(id);
    console.log(student);
};

// UPDATE
const updateStudent = async (id) => {
    const student = await Student.findByIdAndUpdate(
        id,
        { age: 20 },
        { new: true }
    );
    console.log(student);
};

// DELETE
const deleteStudent = async (id) => {
    const student = await Student.findByIdAndDelete(id);
    console.log(student);
};

// Export Model and functions
export {
    Student,
    createStudent,
    findStudents,
    findOneStudent,
    findStudentById,
    updateStudent,
    deleteStudent
};