import type { Response } from "express";

type Success = { status?: number; message: string; data?: unknown };

const sendSuccess = (res: Response, { status = 200, message, data = null }: Success) =>
  res.status(status).json({ success: true, message, data });

export default sendSuccess;
