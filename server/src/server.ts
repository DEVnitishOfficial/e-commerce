import type { AddressInfo } from "node:net";
import mongoose from "mongoose";
import env from "./config/env.ts";
import connectDb from "./config/db.ts";
import app from "./index.ts";
import errorMessage from "./utils/errorMessage.ts";
import { checkDuePayments } from "./services/payment.service.ts";
import { sendDueEmails } from "./services/email.service.ts";
import { issueMissingInvoices } from "./services/invoice.service.ts";
import { checkDueRefunds } from "./services/refund.service.ts";

const PAYMENT_CHECK_MS = 60 * 1000;
const EMAIL_CHECK_MS = 3 * 1000;
const INVOICE_RETRY_MS = 60 * 1000;

const fail = (error: unknown) => {
  console.error("Could not start the server:", errorMessage(error));
  process.exit(1);
};

// Connect first, so the server never accepts requests it cannot answer.
await connectDb().catch(fail);
// Unique indexes keep out double orders and payments. The server must not run when one cannot be created.
await Promise.all(Object.values(mongoose.models).map((model) => model.init())).catch(fail);

const server = app.listen(env.PORT, () => {
  console.log(`Server is listening on http://localhost:${(server.address() as AddressInfo).port}`);
});
server.on("error", fail);

// Once is enough, because every newly confirmed order gets its own. After a problem it is tried again.
const addMissingInvoices = () =>
  issueMissingInvoices().catch((error) => {
    console.error("Some invoices are missing:", errorMessage(error));
    setTimeout(addMissingInvoices, INVOICE_RETRY_MS).unref();
  });
void addMissingInvoices();

// The next round starts only after this one, so rounds never overlap.
const checkPayments = async () => {
  await checkDuePayments().catch((error) => console.error("The payment check failed:", errorMessage(error)));
  await checkDueRefunds().catch((error) => console.error("The refund check failed:", errorMessage(error)));
  setTimeout(checkPayments, PAYMENT_CHECK_MS).unref();
};
void checkPayments();

// Apart from the payments, so a slow email service never delays a refund.
const sendEmails = async () => {
  await sendDueEmails().catch((error) => console.error("Emails could not be sent:", errorMessage(error)));
  setTimeout(sendEmails, EMAIL_CHECK_MS).unref();
};
void sendEmails();

const shutdown = () => {
  // Let running requests finish, but do not wait forever.
  setTimeout(() => process.exit(1), 10000).unref();
  server.close(async () => {
    await mongoose.disconnect();
    process.exit(0);
  });
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
