import { Router } from "express";
import { addAddress, editAddress, getAddresses, removeAddress } from "../controller/address.controller.js";
import authenticate from "../middleware/authenticate.js";
import validate from "../middleware/validate.js";
import { createAddressSchema, updateAddressSchema } from "../validation/address.schema.ts";

const router = Router();
router.use(authenticate);

router.get("/", getAddresses);
router.post("/", validate({ body: createAddressSchema }), addAddress);
router.patch("/:id", validate({ body: updateAddressSchema }), editAddress);
router.delete("/:id", removeAddress);

export default router;
