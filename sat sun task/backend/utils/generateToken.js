import jwt from "jsonwebtoken";

export default function generateToken(userId) {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET must be configured before generating tokens.");
  }
  if (userId === undefined || userId === null || userId === "") {
    throw new TypeError("A user ID is required to generate a token.");
  }

  return jwt.sign({ id: String(userId) }, secret, { expiresIn: "30d" });
}
