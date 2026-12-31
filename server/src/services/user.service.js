import bcrypt from "bcrypt";
import mongoose from "mongoose";
import Order from "../models/order.model.js";
import User from "../models/user.model.js";
import AppError from "../utils/AppError.js";
import escapeRegex from "../utils/escapeRegex.js";
import { createCart } from "./cart.service.js";
import { endAllSessions } from "./session.service.js";

const HASH_ROUNDS = 10;
const UNUSED_HASH = bcrypt.hashSync("no account uses this password", HASH_ROUNDS);

// Lists what may leave the API, so a new private field is never exposed by accident.
const toPublicUser = (user) => ({
  _id: user._id,
  firstName: user.firstName,
  lastName: user.lastName,
  email: user.email,
  mobileNo: user.mobileNo,
  role: user.role,
  createdAt: user.createdAt,
});

// Saves the user and their cart together, so no account can exist without a cart.
const createUser = async ({ password, ...details }) => {
  if (await User.exists({ email: details.email })) {
    throw new AppError(409, "This email is already registered");
  }
  const passwordHash = await bcrypt.hash(password, HASH_ROUNDS);

  return mongoose.connection.transaction(async (session) => {
    const [user] = await User.create([{ ...details, password: passwordHash }], { session });
    await createCart(user, session);
    return user;
  });
};

const checkCredentials = async ({ email, password }) => {
  const user = await User.findOne({ email }).select("+password");
  // Always compare, so an unknown email takes as long as a wrong password.
  const matches = await bcrypt.compare(password, user?.password ?? UNUSED_HASH);
  if (!user || !matches) throw new AppError(401, "Invalid email or password");
  return user;
};

const updateProfile = async (user, changes) => {
  user.set(changes);
  if (changes.mobileNo === null) user.mobileNo = undefined;
  return user.save();
};

const changePassword = async (userId, { currentPassword, newPassword }) => {
  const user = await User.findById(userId).select("+password");
  if (!(await bcrypt.compare(currentPassword, user.password))) {
    throw new AppError(400, "Current password is incorrect");
  }
  user.password = await bcrypt.hash(newPassword, HASH_ROUNDS);
  user.passwordChangedAt = new Date();
  await user.save();
  await endAllSessions(userId);
};

// Every word must start a name or the email address, or be part of the mobile number.
const userFilter = (search) => {
  const words = search?.split(/\s+/).filter(Boolean) ?? [];
  if (!words.length) return {};
  return {
    $and: words.map((word) => {
      const text = escapeRegex(word);
      const start = { $regex: `(^|\\s)${text}`, $options: "i" };
      return { $or: [{ firstName: start }, { lastName: start }, { email: start }, { mobileNo: { $regex: text } }] };
    }),
  };
};

const countOrdersOf = async (users) => {
  const groups = await Order.aggregate([
    { $match: { user: { $in: users.map(({ _id }) => _id) } } },
    { $group: { _id: "$user", count: { $sum: 1 } } },
  ]);
  return new Map(groups.map(({ _id, count }) => [String(_id), count]));
};

const getAllUser = async ({ search, pageNumber, pageSize }) => {
  const filter = userFilter(search);
  const [users, totalItems] = await Promise.all([
    User.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((pageNumber - 1) * pageSize)
      .limit(pageSize),
    User.countDocuments(filter),
  ]);
  const orderCounts = await countOrdersOf(users);
  return {
    content: users.map((user) => ({ ...toPublicUser(user), orderCount: orderCounts.get(String(user._id)) ?? 0 })),
    currentPage: pageNumber,
    totalPages: Math.ceil(totalItems / pageSize),
    totalItems,
  };
};

export { toPublicUser, createUser, checkCredentials, updateProfile, changePassword, getAllUser };
