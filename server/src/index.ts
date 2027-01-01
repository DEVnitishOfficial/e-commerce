import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import env from "./config/env.ts";
import { apiLimiter } from "./middleware/rateLimit.ts";
import { errorHandler, notFound } from "./middleware/errorHandler.ts";
import sendSuccess from "./utils/sendSuccess.ts";
import authRouter from "./routes/auth.route.ts";
import userRouter from "./routes/user.route.ts";
import addressRouter from "./routes/address.route.ts";
import categoryRouter from "./routes/category.route.ts";
import productRouter from "./routes/customerProduct.route.ts";
import adminProductRouter from "./routes/adminProduct.route.ts";
import cartRouter from "./routes/cart.routes.ts";
import cartItemRouter from "./routes/cartItem.route.ts";
import checkoutRouter from "./routes/checkout.route.ts";
import orderRouter from "./routes/customerOrder.route.ts";
import returnRouter from "./routes/return.route.ts";
import reviewRouter from "./routes/review.route.ts";
import ratingRouter from "./routes/rating.route.ts";
import adminOrderRoutes from "./routes/adminOrder.route.ts";
import adminReturnRouter from "./routes/adminReturn.route.ts";
import adminDashboardRouter from "./routes/adminDashboard.route.ts";
import adminReviewRouter from "./routes/adminReview.route.ts";
import checkHealth from "./controller/health.controller.ts";
import clientErrorRouter from "./routes/clientError.route.ts";
import { receiveWebhook } from "./controller/payment.controller.ts";
import adminCouponRouter from "./routes/adminCoupon.route.ts";
import couponRouter from "./routes/coupon.route.ts";
import wishlistRouter from "./routes/wishlist.route.ts";
import paymentRouter from "./routes/payment.routes.ts";

const app = express();

app.set("trust proxy", env.TRUST_PROXY);
app.use(helmet());
app.use(cors({ origin: env.CLIENT_URLS, credentials: true }));
app.get("/health", checkHealth);
// Before the limit and the JSON parser: Razorpay must always get through, and its signature needs the raw body.
app.post("/api/payments/webhook", express.raw({ type: "*/*", limit: "1mb" }), receiveWebhook);
app.use(apiLimiter);
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

app.get("/", (req, res) => sendSuccess(res, { message: "E-commerce API is running" }));

app.use("/auth", authRouter);
app.use("/user", userRouter);
app.use("/api/addresses", addressRouter);
app.use("/api/categories", categoryRouter);
app.use("/api/products", productRouter);
app.use("/api/admin/products", adminProductRouter);
app.use("/api/cart", cartRouter);
app.use("/api/cart_items", cartItemRouter);
app.use("/api/wishlist", wishlistRouter);
app.use("/api/coupons", couponRouter);
app.use("/api/checkout", checkoutRouter);
app.use("/api/orders", orderRouter);
app.use("/api/returns", returnRouter);
app.use("/api/reviews", reviewRouter);
app.use("/api/ratings", ratingRouter);
app.use("/api/admin/dashboard", adminDashboardRouter);
app.use("/api/admin/orders", adminOrderRoutes);
app.use("/api/admin/returns", adminReturnRouter);
app.use("/api/admin/reviews", adminReviewRouter);
app.use("/api/admin/coupons", adminCouponRouter);
app.use("/api/payments", paymentRouter);
app.use("/api/client-errors", clientErrorRouter);

app.use(notFound);
app.use(errorHandler);

export default app;
