import { Router } from "express";
import { addAddress, editAddress, getAddresses, removeAddress } from "../controller/address.controller.ts";
import authenticate from "../middleware/authenticate.ts";
import validate from "../middleware/validate.ts";
import { createAddressSchema, updateAddressSchema } from "../validation/address.schema.ts";

const router = Router();
router.use(authenticate);

router.get("/", getAddresses);
router.post("/", validate({ body: createAddressSchema }, addAddress));
router.patch("/:id", validate({ body: updateAddressSchema }, editAddress));
router.delete("/:id", removeAddress);

export default router;
