import { createAddress, deleteAddress, listAddresses, updateAddress } from "../services/address.service.js";
import asyncHandler from "../utils/asyncHandler.js";
import sendSuccess from "../utils/sendSuccess.js";

const getAddresses = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Addresses fetched", data: await listAddresses(req.user._id) });
});

const addAddress = asyncHandler(async (req, res) => {
  const address = await createAddress(req.user._id, req.body);
  sendSuccess(res, { status: 201, message: "Address added", data: address });
});

const editAddress = asyncHandler(async (req, res) => {
  const address = await updateAddress(req.user._id, req.params.id, req.body);
  sendSuccess(res, { message: "Address updated", data: address });
});

const removeAddress = asyncHandler(async (req, res) => {
  await deleteAddress(req.user._id, req.params.id);
  sendSuccess(res, { message: "Address deleted" });
});

export { getAddresses, addAddress, editAddress, removeAddress };
