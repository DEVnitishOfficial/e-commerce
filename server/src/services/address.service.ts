import mongoose, { type ClientSession } from "mongoose";
import Address, { type AddressDetails, type AddressDocument } from "../models/address.model.ts";
import User from "../models/user.model.ts";
import AppError from "../utils/AppError.ts";
import type { DbSession, Id } from "../utils/types.ts";
import type { AddressChanges, NewAddress } from "../validation/address.schema.ts";

const MAX_ADDRESSES = 20;

const addressDetails = (address: AddressDetails): AddressDetails => ({
  firstName: address.firstName,
  lastName: address.lastName,
  streetAddress: address.streetAddress,
  city: address.city,
  state: address.state,
  zipCode: address.zipCode,
  mobile: address.mobile,
});

// The default is stored once, on the user, so two addresses can never both be the default.
const toPublicAddress = (address: AddressDocument, defaultId: Id | null | undefined) => ({
  _id: address._id,
  ...addressDetails(address),
  isDefault: address._id.equals(defaultId),
});

const getDefaultId = async (userId: Id, session: DbSession) =>
  (await User.findById(userId).select("defaultAddress").session(session))?.defaultAddress;

// An account that was deleted in the meantime stops the transaction, so no address stays behind without an owner.
const setDefault = async (userId: Id, addressId: Id | null, session: ClientSession) => {
  const { matchedCount } = await User.updateOne({ _id: userId }, { defaultAddress: addressId }, { session });
  if (!matchedCount) throw new AppError(401, "Your session is invalid or has expired");
};

// Another customer's address is reported as missing, so its existence is not revealed.
const findOwnAddress = async (userId: Id, addressId: Id, session: DbSession = null) => {
  const address = await Address.findOne({ _id: addressId, user: userId }).session(session);
  if (!address) throw new AppError(404, "Address not found");
  return address;
};

const findDefaultAddress = async (userId: Id) => {
  const defaultId = await getDefaultId(userId, null);
  return defaultId ? Address.findOne({ _id: defaultId, user: userId }) : null;
};

const listAddresses = async (userId: Id) => {
  const [addresses, defaultId] = await Promise.all([
    Address.find({ user: userId }).sort({ _id: -1 }),
    getDefaultId(userId, null),
  ]);
  return addresses
    .map((address) => toPublicAddress(address, defaultId))
    .sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
};

const createAddress = (userId: Id, { isDefault, ...details }: NewAddress) =>
  mongoose.connection.transaction(async (session) => {
    const count = await Address.countDocuments({ user: userId }).session(session);
    if (count >= MAX_ADDRESSES) {
      throw new AppError(409, `You can save up to ${MAX_ADDRESSES} addresses. Delete one first`);
    }

    const address = await new Address({ ...details, user: userId }).save({ session });
    const defaultId = await getDefaultId(userId, session);
    // The first address becomes the default by itself.
    if (defaultId && !isDefault) return toPublicAddress(address, defaultId);
    await setDefault(userId, address._id, session);
    return toPublicAddress(address, address._id);
  });

const updateAddress = (userId: Id, addressId: Id, { isDefault, ...changes }: AddressChanges) =>
  mongoose.connection.transaction(async (session) => {
    const address = await findOwnAddress(userId, addressId, session);
    address.set(changes);
    await address.save({ session });
    if (isDefault) await setDefault(userId, address._id, session);
    return toPublicAddress(address, await getDefaultId(userId, session));
  });

const deleteAddress = (userId: Id, addressId: Id) =>
  mongoose.connection.transaction(async (session) => {
    const address = await findOwnAddress(userId, addressId, session);
    await address.deleteOne({ session });
    if (!address._id.equals(await getDefaultId(userId, session))) return;

    // The default was deleted, so the newest remaining address takes over.
    const next = await Address.findOne({ user: userId }).sort({ _id: -1 }).session(session);
    await setDefault(userId, next?._id ?? null, session);
  });

export {
  addressDetails,
  findOwnAddress,
  findDefaultAddress,
  listAddresses,
  createAddress,
  updateAddress,
  deleteAddress,
};
