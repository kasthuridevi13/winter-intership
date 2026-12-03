import jwt from "jsonwebtoken";

const authMiddleware = (req, res, next) => {
    try {
        // Get JWT token from cookie
        const token = req.cookies.token;

        if (!token) {
            return res.status(401).json({
                message: "Access denied. Please login first."
            });
        }

        // Verify JWT token
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        // Store user information in request
        req.user = decoded;

        // Move to next middleware or route
        next();

    } catch (error) {
        return res.status(401).json({
            message: "Invalid or expired token"
        });
    }
};

export default authMiddleware;