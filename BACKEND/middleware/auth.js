import jwt from "jsonwebtoken";

export function authentication(req, res, next) {
  const authorization = req.headers.authorization;
  const [scheme, token] = authorization?.split(" ") ?? [];

  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ message: "Bearer token is required" });
  }

  try {
    req.user = jwt.verify(token, process.env.JWT_KEY);
    return next();
  } catch (error) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
}
