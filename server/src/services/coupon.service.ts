import mongoose, { type ClientSession, type QueryFilter } from "mongoose";
import Coupon, { type Coupon as CouponFields, type CouponDocument } from "../models/coupon.model.ts";
import Order from "../models/order.model.ts";
import AppError from "../utils/AppError.ts";
import { todayInIndia } from "../utils/day.ts";
import { skipTo, toPage } from "../utils/page.ts";
import type { DbSession, Id } from "../utils/types.ts";
import type { PageRequest } from "../validation/common.ts";
import type { CouponTerms, NewCoupon } from "../validation/coupon.schema.ts";

const MAX_OFFERS = 20;

/** Why a coupon in the bag saves nothing right now. */
type CouponIssue = "UNKNOWN" | "EXPIRED" | "USED_UP" | "NOT_FIRST_ORDER" | "ALREADY_USED" | "MIN_TOTAL";

/** What customers may know about a coupon. */
const toOffer = (coupon: CouponFields) => ({
  code: coupon.code,
  kind: coupon.kind,
  /** Percent, or whole rupees. */
  value: coupon.value,
  /** The most a percentage can save. Null for no limit. */
  maxDiscount: coupon.maxDiscount ?? null,
  /** The bag must cost at least this much, after product discounts. */
  minTotal: coupon.minTotal,
  /** The last day, such as "2027-01-31". Null for no end. */
  endsOn: coupon.endsOn ?? null,
  isFirstOrderOnly: coupon.isFirstOrderOnly,
});

const isUsedUp = ({ usedCount, maxUses }: CouponFields) => maxUses != null && usedCount >= maxUses;
const isOver = ({ endsOn }: CouponFields) => endsOn != null && endsOn < todayInIndia();

// "total" is the price of the bag after product discounts. Always rounded down to whole rupees.
// The website does the same in web/src/features/bag/bag.ts, to show a changed quantity at once.
const savingOf = ({ kind, value, maxDiscount }: CouponFields, total: number) =>
  kind === "AMOUNT" ? value : Math.min(Math.floor((total * value) / 100), maxDiscount ?? Infinity);

/** What a customer has ordered so far. A cancelled order does not count, so its coupon can be used again. */
type History = { hasOrdered: boolean; uses: Map<string, number> };

const loadHistory = async (userId: Id, session: DbSession): Promise<History> => {
  const groups = await Order.aggregate<{ _id: string | null; count: number }>([
    { $match: { user: new mongoose.Types.ObjectId(userId), status: { $ne: "CANCELLED" } } },
    { $group: { _id: "$coupon.code", count: { $sum: 1 } } },
  ]).session(session);
  return {
    hasOrdered: groups.length > 0,
    uses: new Map(groups.flatMap(({ _id, count }) => (_id ? [[_id, count] as const] : []))),
  };
};

const findIssue = (coupon: CouponFields | null, total: number, history: History): CouponIssue | null => {
  // A code that is paused or starts later looks like one that does not exist, so nobody can find it early.
  if (!coupon?.isActive || coupon.startsOn > todayInIndia()) return "UNKNOWN";
  if (isOver(coupon)) return "EXPIRED";
  if (isUsedUp(coupon)) return "USED_UP";
  if (coupon.isFirstOrderOnly && history.hasOrdered) return "NOT_FIRST_ORDER";
  const { maxUsesPerCustomer: limit } = coupon;
  if (limit != null && (history.uses.get(coupon.code) ?? 0) >= limit) return "ALREADY_USED";
  return total < coupon.minTotal ? "MIN_TOTAL" : null;
};

// What the coupon in a bag does right now. It stays in the bag when it cannot be used, with the reason.
const priceCoupon = async (userId: Id, code: string, total: number, session: DbSession) => {
  // One after the other: a transaction does not support parallel operations.
  const coupon = await Coupon.findOne({ code }).session(session).lean();
  const history = await loadHistory(userId, session);
  const issue = findIssue(coupon, total, history);
  return {
    code,
    /** What it saves now, in rupees. Zero when there is an issue. */
    discount: coupon && !issue ? savingOf(coupon, total) : 0,
    issue,
    /** Null when there is no such coupon. */
    offer: coupon && issue !== "UNKNOWN" ? toOffer(coupon) : null,
  };
};

const rupees = (amount: number) => `₹${amount.toLocaleString("en-IN")}`;

const refusals: Record<CouponIssue, (missing: number) => string> = {
  UNKNOWN: () => "We do not know this code. Please check the spelling",
  EXPIRED: () => "This code has expired",
  USED_UP: () => "This code has been used up",
  NOT_FIRST_ORDER: () => "This code is only for a first order",
  ALREADY_USED: () => "You have already used this code",
  MIN_TOTAL: (missing) => `Add items worth ${rupees(missing)} more to use this code`,
};

// Before a code is put in the bag. Later it can stop working there without an error.
const checkCoupon = async (userId: Id, code: string, total: number, session: DbSession) => {
  const { issue, offer } = await priceCoupon(userId, code, total, session);
  if (!issue) return;
  throw new AppError(issue === "UNKNOWN" ? 404 : 409, refusals[issue]((offer?.minTotal ?? 0) - total));
};

// Two orders cannot both take the last use: both change this coupon, so MongoDB makes one of them start again
// and it then finds the coupon used up. The same happens with the bag for two orders of one customer.
const takeCoupon = (code: string, session: ClientSession) =>
  Coupon.updateOne({ code }, { $inc: { usedCount: 1 } }, { session });

const returnCoupon = (code: string, session: ClientSession) =>
  Coupon.updateOne({ code, usedCount: { $gt: 0 } }, { $inc: { usedCount: -1 } }, { session });

const findPublicCoupons = () => {
  const today = todayInIndia();
  const filter: QueryFilter<CouponFields> = {
    isActive: true,
    isPublic: true,
    startsOn: { $lte: today },
    $and: [
      { $or: [{ endsOn: null }, { endsOn: { $gte: today } }] },
      { $or: [{ maxUses: null }, { $expr: { $lt: ["$usedCount", "$maxUses"] } }] },
    ],
  };
  return Coupon.find(filter).sort({ _id: -1 }).lean();
};

// For everyone, also without a login.
const listOffers = async () => (await findPublicCoupons()).slice(0, MAX_OFFERS).map(toOffer);

// Only what this customer can use, the biggest saving first. "missing" is what the bag is short of.
const listBagOffers = async (userId: Id, total: number) => {
  const [coupons, history] = await Promise.all([findPublicCoupons(), loadHistory(userId, null)]);
  return coupons
    .flatMap((coupon) => {
      const issue = findIssue(coupon, total, history);
      if (issue && issue !== "MIN_TOTAL") return [];
      return {
        ...toOffer(coupon),
        /** What it saves with this bag. Zero while the bag is too small. */
        discount: issue ? 0 : savingOf(coupon, total),
        /** How many rupees the bag is short of. Zero when it can be used. */
        missing: Math.max(coupon.minTotal - total, 0),
      };
    })
    .sort((a, b) => b.discount - a.discount || a.missing - b.missing)
    .slice(0, MAX_OFFERS);
};

type CouponState = "RUNNING" | "PLANNED" | "PAUSED" | "ENDED" | "USED_UP";

const stateOf = (coupon: CouponFields): CouponState => {
  if (isOver(coupon)) return "ENDED";
  if (isUsedUp(coupon)) return "USED_UP";
  if (!coupon.isActive) return "PAUSED";
  return coupon.startsOn > todayInIndia() ? "PLANNED" : "RUNNING";
};

const toShopCoupon = (coupon: CouponFields & Pick<CouponDocument, "_id">) => ({
  _id: coupon._id,
  ...toOffer(coupon),
  /** The first day, such as "2027-01-01". */
  startsOn: coupon.startsOn,
  /** For all customers together. Null for no limit. */
  maxUses: coupon.maxUses ?? null,
  /** Null for no limit. */
  maxUsesPerCustomer: coupon.maxUsesPerCustomer ?? null,
  /** False for a code that the shop does not show to anyone. */
  isPublic: coupon.isPublic,
  isActive: coupon.isActive,
  /** Orders with this coupon, without the cancelled ones. */
  usedCount: coupon.usedCount,
  state: stateOf(coupon),
  /** Send it back with a change. It is refused when someone else has changed the coupon since. */
  revision: coupon.revision,
});

const listCoupons = async (page: PageRequest) => {
  const [coupons, totalItems] = await Promise.all([
    Coupon.find().sort({ _id: -1 }).skip(skipTo(page)).limit(page.pageSize).lean(),
    Coupon.countDocuments(),
  ]);
  return toPage(coupons.map(toShopCoupon), totalItems, page);
};

const notFound = () => new AppError(404, "Coupon not found");

const getCoupon = async (id: Id) => {
  const coupon = await Coupon.findById(id).lean();
  if (!coupon) throw notFound();
  return toShopCoupon(coupon);
};

const createCoupon = async (coupon: NewCoupon) => {
  if (await Coupon.exists({ code: coupon.code })) {
    throw new AppError(409, "This code exists already", [{ field: "code", message: "exists already" }]);
  }
  return toShopCoupon(await Coupon.create(coupon));
};

const updateCoupon = async (id: Id, { revision, ...terms }: CouponTerms) => {
  const coupon = await Coupon.findOneAndUpdate(
    { _id: id, revision },
    { ...terms, $inc: { revision: 1 } },
    { returnDocument: "after", runValidators: true }
  );
  if (coupon) return toShopCoupon(coupon);
  if (!(await Coupon.exists({ _id: id }))) throw notFound();
  throw new AppError(409, "This coupon was changed in the meantime. Please check it again");
};

// For a typing mistake. Once an order has used it, pausing is the way, so the shop can still look it up.
const deleteCoupon = async (id: Id) => {
  const { deletedCount } = await Coupon.deleteOne({ _id: id, usedCount: 0 });
  if (deletedCount) return;
  if (!(await Coupon.exists({ _id: id }))) throw notFound();
  throw new AppError(409, "Orders have used this coupon, so it cannot be deleted. Pause it instead");
};

export type { CouponIssue, CouponState };
export {
  priceCoupon,
  checkCoupon,
  takeCoupon,
  returnCoupon,
  listOffers,
  listBagOffers,
  listCoupons,
  getCoupon,
  createCoupon,
  updateCoupon,
  deleteCoupon,
};
