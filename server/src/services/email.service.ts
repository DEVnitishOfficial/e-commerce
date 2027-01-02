import type { ClientSession } from "mongoose";
import { sendMail } from "../config/mailer.ts";
import Email, { type Email as EmailFields, type EmailDocument } from "../models/email.model.ts";
import EmailSlot from "../models/emailSlot.model.ts";
import Order from "../models/order.model.ts";
import Return from "../models/return.model.ts";
import User from "../models/user.model.ts";
import type { EmailKind } from "../utils/emailKind.ts";
import errorMessage from "../utils/errorMessage.ts";
import type { Id } from "../utils/types.ts";
import { layOut, type Content } from "./emailLayout.ts";
import { confirmEmail, orderEmail, passwordChanged, passwordReset, returnEmail } from "./emailText.ts";
import { createUserToken } from "./userToken.service.ts";

// How an email is sent:
// 1. Whoever changes something saves the email with it, in the same transaction. That is quick, and never fails
//    because an email service is down.
// 2. Every few seconds the server sends what is waiting. What fails is tried again, with longer and longer breaks.

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
// Nobody else may send the same email during this time. Longer than any try can take.
const CLAIM_MS = 5 * MINUTE_MS;
// Someone who waits for a new password has given up by then. News about an order is still useful the next day.
const GIVE_UP_MS: Partial<Record<EmailKind, number>> = { PASSWORD_RESET: HOUR_MS };
const DEFAULT_GIVE_UP_MS = 2 * DAY_MS;
// How long we can still see what was sent. Anyone can type any address into "Forgot password", so that is short.
const KEEP_MS: Partial<Record<EmailKind, number>> = { PASSWORD_RESET: DAY_MS };
const DEFAULT_KEEP_MS = 30 * DAY_MS;
const EMAILS_PER_ROUND = 100;
// Then the email service itself has a problem. The others would only fail too.
const FAILURES_PER_ROUND = 3;
type Limit = { count: number; period: number };
// For links that anyone can ask for.
const LINK_LIMIT: Limit = { count: 3, period: HOUR_MS };
// Anyone can sign up with the address of another person, and then change the password or order and cancel all day.
// So an address that is not confirmed gets only this much. The warning about the password has its own places, so
// orders cannot use them up.
const UNCONFIRMED_LIMIT: Limit = { count: 10, period: DAY_MS };
const WARNING_LIMIT: Limit = { count: 3, period: DAY_MS };

type About = { user?: Id; to?: string; order?: Id; orderReturn?: Id };

const queueEmail = async (kind: EmailKind, about: About, session?: ClientSession) => {
  const expiresAt = new Date(Date.now() + (KEEP_MS[kind] ?? DEFAULT_KEEP_MS));
  await new Email({ kind, ...about, sendAt: new Date(), expiresAt }).save({ session });
};

/**
 * Nobody can fill the mailbox of another person. Takes one of the few places that an address has in this time, and
 * gives back whether one was free. Counting the sent emails would let several requests at the same moment through.
 */
const mayWriteTo = async (to: string, kind: EmailKind | "UNCONFIRMED", { count, period } = LINK_LIMIT) => {
  const now = Date.now();
  for (let number = 1; number <= count; number++) {
    try {
      // Makes a new place, or takes one that is free again. A place that is still taken cannot be made twice.
      await EmailSlot.updateOne(
        { _id: `${kind}:${to}:${number}`, expiresAt: { $lte: new Date(now) } },
        { expiresAt: new Date(now + period) },
        { upsert: true }
      );
      return true;
    } catch (error) {
      if ((error as { code?: unknown }).code !== 11000) throw error;
    }
  }
  return false;
};

// Links are not counted here, because they were counted when somebody asked for them.
const mayWriteToUnconfirmed = (to: string, kind: EmailKind) => {
  if (kind === "CONFIRM_EMAIL" || kind === "PASSWORD_RESET") return true;
  if (kind === "PASSWORD_CHANGED") return mayWriteTo(to, kind, WARNING_LIMIT);
  return mayWriteTo(to, "UNCONFIRMED", UNCONFIRMED_LIMIT);
};

/** Null when there is nothing to write any more, for example because the account was deleted. */
const write = async ({ kind, user: userId, to, order: orderId, orderReturn, tries }: EmailFields) => {
  // For a new password we know only the address. Whether it has an account is first looked up here, so the
  // request takes equally long for every address.
  const user = userId ? await User.findById(userId) : to ? await User.findOne({ email: to }) : null;
  if (!user) return null;
  // When it is sent again, it already has its place.
  if (!user.emailConfirmedAt && tries === 1 && !(await mayWriteToUnconfirmed(user.email, kind))) return null;
  const reader = { firstName: user.emailConfirmedAt ? user.firstName : undefined };

  const content = async (): Promise<Content | null> => {
    switch (kind) {
      case "CONFIRM_EMAIL":
        return user.emailConfirmedAt ? null : confirmEmail(await createUserToken(user._id, "CONFIRM_EMAIL"));
      case "PASSWORD_RESET":
        return passwordReset(await createUserToken(user._id, "RESET_PASSWORD"));
      case "PASSWORD_CHANGED":
        return passwordChanged();
      case "RETURN_REQUESTED":
      case "RETURN_APPROVED":
      case "RETURN_REJECTED":
      case "RETURN_SHIPPED":
      case "RETURN_REFUNDED": {
        const found = await Return.findById(orderReturn).lean();
        return found && returnEmail(kind, found);
      }
      default: {
        const order = await Order.findById(orderId).lean();
        return order && orderEmail(kind, order, reader);
      }
    }
  };
  const result = await content();
  return result && { to: user.email, ...layOut(result) };
};

const send = async (email: EmailDocument) => {
  const mail = await write(email);
  if (mail) await sendMail({ id: email.id, kind: email.kind, ...mail });
  await Email.updateOne({ _id: email._id }, { sendAt: null, ...(mail && { sentAt: new Date() }) });
};

const planNextTry = async ({ _id, kind, tries, createdAt }: EmailDocument, error: unknown) => {
  const isTooLate = Date.now() - createdAt.getTime() > (GIVE_UP_MS[kind] ?? DEFAULT_GIVE_UP_MS);
  console.error(`The email ${kind} ${_id} could not be sent${isTooLate ? ", giving up" : ""}:`, errorMessage(error));
  // After 1, 2, 4, 8 minutes and so on, and at least once an hour.
  const pause = Math.min(2 ** (tries - 1) * MINUTE_MS, HOUR_MS);
  await Email.updateOne(
    { _id },
    isTooLate ? { sendAt: null, failedAt: new Date() } : { sendAt: new Date(Date.now() + pause) }
  );
};

/** Runs every few seconds. Several servers can do this at once, because each email is given to only one of them. */
const sendDueEmails = async () => {
  let failures = 0;
  for (let count = 0; count < EMAILS_PER_ROUND && failures < FAILURES_PER_ROUND; count++) {
    const email = await Email.findOneAndUpdate(
      { sendAt: { $lte: new Date(), $type: "date" } },
      { sendAt: new Date(Date.now() + CLAIM_MS), $inc: { tries: 1 } },
      { sort: { sendAt: 1 }, returnDocument: "after" }
    );
    if (!email) return;
    try {
      await send(email);
      failures = 0;
    } catch (error) {
      failures++;
      await planNextTry(email, error);
    }
  }
};

export { mayWriteTo, queueEmail, sendDueEmails };
