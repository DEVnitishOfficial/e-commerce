import bcrypt from "bcrypt";
import mongoose, { type QueryFilter, type Types } from "mongoose";
import Order from "../models/order.model.ts";
import User, { type User as UserFields, type UserDocument } from "../models/user.model.ts";
import AppError from "../utils/AppError.ts";
import escapeRegex from "../utils/escapeRegex.ts";
import { skipTo, toPage } from "../utils/page.ts";
import type { Id } from "../utils/types.ts";
import type { Login, NewUser, PasswordChange, ProfileChanges, UserQuery } from "../validation/user.schema.ts";
import { createCart } from "./cart.service.ts";
import { endAllSessions } from "./session.service.ts";

const HASH_ROUNDS = 10;
const UNUSED_HASH = bcrypt.hashSync("no account uses this password", HASH_ROUNDS);

// Lists what may leave the API, so a new private field is never exposed by accident.
const toPublicUser = (user: UserDocument) => ({
  _id: user._id,
  firstName: user.firstName,
  lastName: user.lastName,
  email: user.email,
  mobileNo: user.mobileNo,
  role: user.role,
  createdAt: user.createdAt,
});

// Saves the user and their cart together, so no account can exist without a cart.
const createUser = async ({ password, ...details }: NewUser) => {
  if (await User.exists({ email: details.email })) {
    throw new AppError(409, "This email is already registered");
  }
  const passwordHash = await bcrypt.hash(password, HASH_ROUNDS);

  return mongoose.connection.transaction(async (session) => {
    const user = await new User({ ...details, password: passwordHash }).save({ session });
    await createCart(user._id, session);
    return user;
  });
};

const checkCredentials = async ({ email, password }: Login) => {
  const user = await User.findOne({ email }).select("+password");
  // Always compare, so an unknown email takes as long as a wrong password.
  const matches = await bcrypt.compare(password, user?.password ?? UNUSED_HASH);
  if (!user || !matches) throw new AppError(401, "Invalid email or password");
  return user;
};

const updateProfile = async (user: UserDocument, changes: ProfileChanges) => {
  user.set(changes);
  if (changes.mobileNo === null) user.mobileNo = undefined;
  return user.save();
};

const changePassword = async (userId: Id, { currentPassword, newPassword }: PasswordChange) => {
  const user = await User.findById(userId).select("+password");
  if (!user || !(await bcrypt.compare(currentPassword, user.password))) {
    throw new AppError(400, "Current password is incorrect");
  }
  user.password = await bcrypt.hash(newPassword, HASH_ROUNDS);
  user.passwordChangedAt = new Date();
  await user.save();
  await endAllSessions(userId);
};

// Every word must start a name or the email address, or be part of the mobile number.
const userFilter = (search: string | undefined): QueryFilter<UserFields> => {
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

const countOrdersOf = async (users: UserDocument[]) => {
  const groups = await Order.aggregate<{ _id: Types.ObjectId; count: number }>([
    { $match: { user: { $in: users.map(({ _id }) => _id) } } },
    { $group: { _id: "$user", count: { $sum: 1 } } },
  ]);
  return new Map(groups.map(({ _id, count }) => [String(_id), count]));
};

const getAllUser = async ({ search, ...page }: UserQuery) => {
  const filter = userFilter(search);
  const [users, totalItems] = await Promise.all([
    User.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skipTo(page)).limit(page.pageSize),
    User.countDocuments(filter),
  ]);
  const orderCounts = await countOrdersOf(users);
  const content = users.map((user) => ({
    ...toPublicUser(user),
    orderCount: orderCounts.get(String(user._id)) ?? 0,
  }));
  return toPage(content, totalItems, page);
};

export { toPublicUser, createUser, checkCredentials, updateProfile, changePassword, getAllUser };
