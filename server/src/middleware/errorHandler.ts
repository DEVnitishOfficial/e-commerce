import type { ErrorRequestHandler, RequestHandler } from "express";
import mongoose from "mongoose";
import AppError from "../utils/AppError.ts";

const notFound: RequestHandler = (req, res, next) => next(new AppError(404, "Route not found"));

// Libraries add their own fields to an error, so nothing about it is certain.
type LibraryError = {
  code?: unknown;
  keyPattern?: object;
  type?: unknown;
  expose?: unknown;
  status?: unknown;
  message?: unknown;
};

// Turns known library errors into client errors. Anything else is a bug and becomes a 500.
const toAppError = (error: unknown) => {
  if (error instanceof AppError) return error;

  if (error instanceof mongoose.Error.ValidationError) {
    const details = Object.values(error.errors).map(({ path, message }) => ({ field: path, message }));
    return new AppError(400, "Validation failed", details);
  }
  if (error instanceof mongoose.Error.CastError) {
    return new AppError(400, `Invalid value for ${error.path}`);
  }

  const { code, keyPattern, type, expose, status, message } = (error ?? {}) as LibraryError;
  if (code === 11000) {
    const fields = Object.keys(keyPattern ?? {}).join(", ");
    return new AppError(409, `Already exists: ${fields || "duplicate value"}`);
  }
  if (type === "entity.parse.failed") return new AppError(400, "Request body is not valid JSON");
  if (type === "entity.too.large") return new AppError(413, "Request body is too large");
  if (expose && typeof status === "number" && status >= 400 && status < 500) {
    return new AppError(status, String(message));
  }
  return null;
};

// Express recognises an error handler by its four parameters.
const errorHandler: ErrorRequestHandler = (error, req, res, next) => {
  if (res.headersSent) return next(error);

  const known = toAppError(error);
  if (!known) console.error(`${req.method} ${req.baseUrl}${req.path} failed:`, error);

  const { status, message, details } = known ?? new AppError(500, "Something went wrong");
  return res.status(status).json({ success: false, message, ...(details && { errors: details }) });
};

export { notFound, errorHandler };
