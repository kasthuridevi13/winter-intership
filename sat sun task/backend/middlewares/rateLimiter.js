import rateLimit from "express-rate-limit";

const rateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes

  limit: 100, // Maximum 100 requests per IP

  message: {
    success: false,
    message: "Too many requests. Please try again after 15 minutes."
  },

  standardHeaders: "draft-7",
  legacyHeaders: false,

  handler: (req, res) => {
    res.status(429).json({
      success: false,
      message: "Too many requests. Please try again after 15 minutes."
    });
  }
});

export default rateLimiter;