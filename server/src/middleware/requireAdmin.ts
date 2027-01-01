import type { NextFunction, Request, Response } from "express";
import AppError from "../utils/AppError.ts";

// Use after authenticate. The role comes from the database, not from the token.
const requireAdmin = <Params, ResBody, Body, Query>(
  req: Request<Params, ResBody, Body, Query>,
  res: Response<ResBody>,
  next: NextFunction
) => next(req.user?.role === "ADMIN" ? undefined : new AppError(403, "Admin access required"));

export default requireAdmin;
