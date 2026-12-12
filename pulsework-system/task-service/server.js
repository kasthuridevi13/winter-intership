import express from "express";
const app = express();
app.use(express.json());
app.get("/users", (req, res) => {
    res.json({ message: "List of users" });
});
app.listen(5002, () => {
    console.log("User service is running on port 5002");
});