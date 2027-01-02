import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import mongoose from "mongoose";

// Settings already in the environment win over .env, so tests never touch the development database.
const TEST_ENV = {
  NODE_ENV: "test",
  MONGO_URI: `mongodb://127.0.0.1:27017/e-commerce-test-${process.pid}?replicaSet=rs0`,
  JWT_SECRET: "test-secret-that-is-longer-than-32-characters",
  CLIENT_URLS: "http://localhost:3001",
  AUTH_RATE_LIMIT_MAX: "5",
  RAZORPAY_KEY_ID: "",
  RAZORPAY_SECRET: "",
  RAZORPAY_WEBHOOK_SECRET: "",
  WEBSITE_KEY: "",
  SHOP_NAME: "",
  SHOP_ADDRESS: "21 Weavers Lane, Jaipur 302001",
  SHOP_EMAIL: "",
  SMTP_HOST: "",
  SMTP_USER: "",
  SMTP_PASSWORD: "",
  EMAIL_FROM: "",
  EMAIL_FOLDER: path.join(tmpdir(), `e-commerce-emails-${process.pid}`),
};

// Starts the API on a free port with its own database, which stop() deletes.
const startApi = async (overrides) => {
  Object.assign(process.env, TEST_ENV, overrides);
  const { default: app } = await import("../src/index.ts");
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 5000 });
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  const server = await new Promise((resolve) => {
    const listening = app.listen(0, () => resolve(listening));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  const stop = async () => {
    server.closeAllConnections();
    server.close();
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    await rm(process.env.EMAIL_FOLDER, { recursive: true, force: true });
  };

  const api = async (method, path, { token, body, headers } = {}) => {
    const response = await fetch(baseUrl + path, {
      method,
      headers: {
        "content-type": "application/json",
        ...(token && { authorization: `Bearer ${token}` }),
        ...headers,
      },
      body: typeof body === "string" ? body : body && JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
    });
    const isFile = response.headers.get("content-type") === "application/pdf";
    const answer = isFile ? Buffer.from(await response.arrayBuffer()) : await response.json();
    return { status: response.status, headers: response.headers, body: answer };
  };

  return { api, stop };
};

export { startApi, TEST_ENV };
