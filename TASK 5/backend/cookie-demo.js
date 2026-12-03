import express from "express";
import cookieParser from "cookie-parser";

const app = express();

app.use(cookieParser());

// Create cookie
app.get("/set-cookie", (req, res) => {
    res.cookie("username", "Kavimalar", {
        httpOnly: true,
        maxAge: 60 * 60 * 1000
    });

    res.send("Cookie stored successfully!");
});

// Read cookie
app.get("/get-cookie", (req, res) => {
    const username = req.cookies.username;
    res.send(`Welcome ${username}`);
});

//delete cookie
app.get("/delete-cookie", (req, res) => {
    res.clearCookie("username");
    res.send("Cookie deleted successfully!");
});
// Start server
app.listen(5000, () => {
    console.log("Server running on port 5000");
});