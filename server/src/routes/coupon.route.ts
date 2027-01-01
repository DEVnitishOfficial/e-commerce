import { Router } from "express";
import { getOffers } from "../controller/coupon.controller.ts";

const router = Router();

router.get("/", getOffers);

export default router;
