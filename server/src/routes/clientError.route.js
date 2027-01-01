import { Router } from "express";
import { z } from "zod";
import { reportLimiter } from "../middleware/rateLimit.js";
import validate from "../middleware/validate.js";
import sendSuccess from "../utils/sendSuccess.ts";

const router = Router();

const reportSchema = z.object({
  message: z.string().max(500),
  stack: z.string().max(4000).optional(),
  // Without anything after "?", which can hold what a customer searched for.
  page: z.string().max(300).transform((page) => page.split(/[?#]/)[0]),
});

// The website sends errors here that happened in a customer's browser, so they appear in the server's log.
// Anyone can send anything, so it is written as one line of JSON, which cannot look like another log entry.
router.post("/", reportLimiter, validate({ body: reportSchema }), (req, res) => {
  console.error("Error in a browser:", JSON.stringify(req.body));
  sendSuccess(res, { message: "Received" });
});

export default router;
