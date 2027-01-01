import { Router } from "express";
import { getCategories } from "../controller/category.controller.ts";

const router = Router();

router.get("/", getCategories);

export default router;
