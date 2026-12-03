import express from 'express';
import User from '../models/UserModel.js';

const router = express.Router();

// CREATE - POST
router.post("/", async (req, res) => {
    try {
        const user = new User(req.body);

        await user.save();

        res.status(201).json({
            message: "User member added successfully",
            data: user
        });

    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});


// READ ALL - GET
router.get("/", async (req, res) => {
    try {
        const user = await User.find();

        res.status(200).json(user);

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});


// READ BY ID - GET
router.get("/:id", async (req, res) => {
    try {
        const user = await User.findById(req.params.id);

        if (!user) {
            return res.status(404).json({
                message: "User member not found"
            });
        }

        res.status(200).json(user);

    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});


// UPDATE - PUT
router.put("/:id", async (req, res) => {
    try {
        const user = await User.findByIdAndUpdate(
            req.params.id,
            req.body,
            {
                new: true,
                runValidators: true
            }
        );

        if (!user) {
            return res.status(404).json({
                message: "User member not found"
            });
        }

        res.status(200).json({
            message: "Updated successfully",
            data: user
        });

    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});


// DELETE - DELETE
router.delete("/:id", async (req, res) => {
    try {
        const user = await User.findByIdAndDelete(req.params.id);

        if (!user) {
            return res.status(404).json({
                message: "User member not found"
            });
        }

        res.status(200).json({
            message: "Deleted successfully",
            data: user
        });

    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

export default router;

// Draft helper kept commented until cloudinary and streamifier are imported:
// const uplodeToCloudinary = async (file) => {
//     return new Promise((resolve, reject) => {
//         const stream = cloudinary.uploader.upload_stream(
//             {
//                 folder: "user_management",
//                 resource_type: "image"
//             },
//             (error, result) => {
//                 if (error) {
//                     return reject(error);
//                 }
//                 resolve(result);
//             }
//         );
//         streamifier.createReadStream(file.buffer).pipe(stream);
//     });
// };