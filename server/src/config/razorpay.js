import env from "./env.js";
import AppError from "../utils/AppError.js";

const API_URL = "https://api.razorpay.com/v1";
const TIMEOUT_MS = 8000;

const isOnlinePaymentReady = () => Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_SECRET);

// Returns Razorpay's answer. "path" starts with a slash, such as "/orders".
const callRazorpay = async (method, path, body) => {
  if (!isOnlinePaymentReady()) throw new AppError(503, "Online payment is not available");
  const login = Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_SECRET}`).toString("base64");

  let response;
  let result;
  try {
    response = await fetch(API_URL + path, {
      method,
      headers: { authorization: `Basic ${login}`, "content-type": "application/json" },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    result = await response.json();
  } catch (error) {
    console.error(`Razorpay ${method} ${path} could not be reached:`, error.message);
    throw new AppError(502, "The payment service did not answer. Please try again");
  }
  if (!response.ok) {
    console.error(`Razorpay ${method} ${path} answered ${response.status}:`, result?.error?.description);
    throw new AppError(502, "The payment service refused the request. Please try again");
  }
  return result;
};

export { callRazorpay, isOnlinePaymentReady };
