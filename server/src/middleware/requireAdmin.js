import AppError from "../utils/AppError.ts";

// Use after authenticate. The role comes from the database, not from the token.
const requireAdmin = (req, res, next) =>
  next(req.user?.role === "ADMIN" ? undefined : new AppError(403, "Admin access required"));

export default requireAdmin;
