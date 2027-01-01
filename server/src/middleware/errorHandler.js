import mongoose from "mongoose";
import AppError from "../utils/AppError.ts";

const notFound = (req, res, next) => next(new AppError(404, "Route not found"));

// Turns known library errors into client errors. Anything else is a bug and becomes a 500.
const toAppError = (error) => {
  if (error instanceof AppError) return error;

  if (error instanceof mongoose.Error.ValidationError) {
    const details = Object.values(error.errors).map(({ path, message }) => ({ field: path, message }));
    return new AppError(400, "Validation failed", details);
  }
  if (error instanceof mongoose.Error.CastError) {
    return new AppError(400, `Invalid value for ${error.path}`);
  }
  if (error?.code === 11000) {
    const fields = Object.keys(error.keyPattern ?? {}).join(", ");
    return new AppError(409, `Already exists: ${fields || "duplicate value"}`);
  }
  if (error?.type === "entity.parse.failed") return new AppError(400, "Request body is not valid JSON");
  if (error?.type === "entity.too.large") return new AppError(413, "Request body is too large");
  if (error?.expose && error.status >= 400 && error.status < 500) {
    return new AppError(error.status, error.message);
  }
  return null;
};

// Express recognises an error handler by its four parameters.
const errorHandler = (error, req, res, next) => {
  if (res.headersSent) return next(error);

  const known = toAppError(error);
  if (!known) console.error(`${req.method} ${req.baseUrl}${req.path} failed:`, error);

  const { status, message, details } = known ?? { status: 500, message: "Something went wrong" };
  return res.status(status).json({ success: false, message, ...(details && { errors: details }) });
};

export { notFound, errorHandler };
