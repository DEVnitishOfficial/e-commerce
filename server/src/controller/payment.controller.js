import AppError from "../utils/AppError.js";

// TODO(step 7): the old code could mark any order as paid, so it is switched off until it is rebuilt.
const paymentUnavailable = (req, res, next) => next(new AppError(503, "Online payment is not available yet"));

export { paymentUnavailable as paymentLinkCreate, paymentUnavailable as paymentInfoUpdate };
