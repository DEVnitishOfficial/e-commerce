import { Router, type RequestHandler } from "express";
import { z } from "zod";
import { reportLimiter } from "../middleware/rateLimit.ts";
import validate from "../middleware/validate.ts";
import sendSuccess from "../utils/sendSuccess.ts";

const router = Router();

const reportSchema = z.object({
  message: z.string().max(500),
  stack: z.string().max(4000).optional(),
  // Without anything after "?", which can hold what a customer searched for.
  page: z.string().max(300).transform((page) => page.split(/[?#]/)[0]),
});

// Anyone can send anything, so it is written as one line of JSON, which cannot look like another log entry.
const logReport: RequestHandler = (req, res) => {
  console.error("Error in a browser:", JSON.stringify(req.body));
  sendSuccess(res, { message: "Received" });
};

// The website sends errors here that happened in a customer's browser, so they appear in the server's log.
router.post("/", reportLimiter, validate({ body: reportSchema }, logReport));

export default router;
