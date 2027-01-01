import { currentUser } from "../middleware/authenticate.ts";
import { createAddress, deleteAddress, listAddresses, updateAddress } from "../services/address.service.ts";
import asyncHandler from "../utils/asyncHandler.ts";
import sendSuccess from "../utils/sendSuccess.ts";
import type { ApiRequest, WithId } from "../utils/types.ts";
import type { AddressChanges, NewAddress } from "../validation/address.schema.ts";

const getAddresses = asyncHandler(async (req, res) => {
  sendSuccess(res, { message: "Addresses fetched", data: await listAddresses(currentUser(req)._id) });
});

const addAddress = asyncHandler(async (req: ApiRequest<unknown, NewAddress>, res) => {
  const address = await createAddress(currentUser(req)._id, req.body);
  sendSuccess(res, { status: 201, message: "Address added", data: address });
});

const editAddress = asyncHandler(async (req: ApiRequest<WithId, AddressChanges>, res) => {
  const address = await updateAddress(currentUser(req)._id, req.params.id, req.body);
  sendSuccess(res, { message: "Address updated", data: address });
});

const removeAddress = asyncHandler(async (req: ApiRequest<WithId>, res) => {
  await deleteAddress(currentUser(req)._id, req.params.id);
  sendSuccess(res, { message: "Address deleted" });
});

export { getAddresses, addAddress, editAddress, removeAddress };
