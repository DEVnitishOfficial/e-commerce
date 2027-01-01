import env from "./env.ts";
import AppError from "../utils/AppError.ts";
import errorMessage from "../utils/errorMessage.ts";

const API_URL = "https://api.razorpay.com/v1";
const TIMEOUT_MS = 8000;

// Razorpay counts in paise.
const toPaise = (rupees: number) => Math.round(rupees * 100);

const isOnlinePaymentReady = () => Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_SECRET);

// Returns Razorpay's answer. "path" starts with a slash, such as "/orders".
// The caller says what the answer looks like. TypeScript cannot check what another company sends.
const callRazorpay = async <Answer>(method: "GET" | "POST", path: string, body?: object): Promise<Answer> => {
  if (!isOnlinePaymentReady()) throw new AppError(503, "Online payment is not available");
  const login = Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_SECRET}`).toString("base64");

  let response: Response;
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
    console.error(`Razorpay ${method} ${path} could not be reached:`, errorMessage(error));
    throw new AppError(502, "The payment service did not answer. Please try again");
  }
  if (!response.ok) {
    console.error(`Razorpay ${method} ${path} answered ${response.status}:`, result?.error?.description);
    throw new AppError(502, "The payment service refused the request. Please try again");
  }
  return result;
};

export { callRazorpay, isOnlinePaymentReady, toPaise };
