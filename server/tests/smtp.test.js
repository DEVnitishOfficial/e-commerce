import assert from "node:assert/strict";
import { after as afterAll, before as beforeAll, it } from "node:test";
import mongoose from "mongoose";
import { SMTPServer } from "smtp-server";
import { startApi } from "./helpers.js";

// Against a real email server on this computer, which keeps what it gets.
let api;
let stop;
let sendDueEmails;
let refusal = null;
const received = [];
const mailServer = new SMTPServer({
  authOptional: true,
  disabledCommands: ["STARTTLS"],
  onData(stream, session, done) {
    let raw = "";
    stream.on("data", (chunk) => (raw += chunk));
    stream.on("end", () => {
      if (!refusal) received.push({ to: session.envelope.rcptTo[0].address, raw });
      done(refusal);
    });
  },
});

beforeAll(async () => {
  await new Promise((resolve) => {
    mailServer.listen(0, "127.0.0.1", resolve);
  });
  const SMTP_PORT = String(mailServer.server.address().port);
  ({ api, stop } = await startApi({ SMTP_HOST: "127.0.0.1", SMTP_PORT, EMAIL_FROM: "hello@taana.example" }));
  ({ sendDueEmails } = await import("../src/services/email.service.ts"));
});
afterAll(async () => {
  await stop?.();
  await new Promise((resolve) => {
    mailServer.close(resolve);
  });
});

const emails = () => mongoose.model("emails");
const signup = async (email) => {
  const body = { firstName: "Asha", lastName: "Rao", email, password: "password123" };
  assert.equal((await api("POST", "/auth/signup", { body })).status, 201);
};

it("tries again after a problem, and sends each email once", async (t) => {
  const log = t.mock.method(console, "error", () => {});
  refusal = new Error("The mailbox is busy");
  await signup("asha@example.com");
  await sendDueEmails();
  assert.equal(log.mock.callCount(), 1);
  const [waiting] = await emails().find();
  assert.equal(waiting.tries, 1);
  assert.ok(waiting.sendAt > new Date(), "not at once");
  await sendDueEmails();
  assert.equal((await emails().findOne()).tries, 1);

  refusal = null;
  await emails().updateMany({}, { sendAt: new Date() });
  // Two servers at the same time.
  await Promise.all([sendDueEmails(), sendDueEmails()]);
  assert.equal(received.length, 1);
  const [{ to, raw }] = received;
  assert.equal(to, "asha@example.com");
  assert.match(raw, /^From: Taana <hello@taana\.example>/m);
  assert.match(raw, new RegExp(`^Message-ID: <${waiting._id}@taana\\.example>`, "mi"));
  assert.ok((await emails().findOne()).sentAt);
});

it("gives up in the end", async (t) => {
  t.mock.method(console, "error", () => {});
  refusal = new Error("No");
  await signup("ravi@example.com");
  const old = { createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000) };
  await emails().collection.updateOne({ to: "ravi@example.com" }, { $set: old });
  await sendDueEmails();
  const email = await emails().findOne({ to: "ravi@example.com" });
  assert.equal(email.sendAt, null);
  assert.ok(email.failedAt);
});
