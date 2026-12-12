import express from "express";
const router = express.Router();
const students = [];
router.get("/", (req, res) => {
    res.json(students);
});

router.post("/", (req, res) => {
    const { name, email } = req.body;

    if (!name || !email) {
        return res.status(400).json({
            message: "Name and email are required"
        });
    }

    const student = {
        id: Date.now(),
        name,
        email
    };
    students.push(student);
    res.status(201).json({
        message: "student added",
        student
    });

});
export default router;