const roleMiddleware = (...allowedRoles) => {
    return (req, res, next) => {

        // Check logged-in user's role
        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                message: "Access denied. You don't have permission."
            });
        }

        // Allow access
        next();
    };
};

export default roleMiddleware;