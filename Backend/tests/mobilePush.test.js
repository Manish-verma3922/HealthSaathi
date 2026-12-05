// Mobile app push notifications (Expo push tokens). Needs a real MongoDB, like integration.test.js:
//   TEST_MONGODB_URI=mongodb://127.0.0.1:27017 npm test
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import MobilePushToken from "../models/MobilePushToken.js";
import { sendMobilePush } from "../utils/mobilePush.js";

const baseUri = process.env.TEST_MONGODB_URI;
const skip = baseUri ? false : "set TEST_MONGODB_URI to run integration tests";

let server;
let baseUrl;

const request = async (method, path, body, token) => {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
};

const signUp = async (email, mobile) => (await request("POST", "/auth/register", {
  fullName: "Push Tester", email, mobile, password: "push-password", role: "patient", acceptedTerms: true,
  profile: { address: "12 Test Street", city: "Gorakhpur", state: "UP", pincode: "273001" },
})).body;

const TOKEN_A = "ExponentPushToken[aaaaaaaaaaaaaaaaaaaaaa]";
const TOKEN_B = "ExponentPushToken[bbbbbbbbbbbbbbbbbbbbbb]";

before(async () => {
  if (skip) return;
  process.env.JWT_SECRET ||= "integration-test-secret-with-at-least-32-chars";
  process.env.NODE_ENV = "test";
  process.env.AUTH_RATE_LIMIT ||= "1000";
  process.env.API_RATE_LIMIT ||= "100000";
  process.env.SIGNUP_VERIFICATION = "off";
  await mongoose.connect(baseUri, { dbName: `healthsathi_push_test_${Date.now()}` });
  const { default: app } = await import("../app.js");
  server = await new Promise((resolve) => {
    const listening = app.listen(0, () => resolve(listening));
  });
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
  if (skip) return;
  await new Promise((resolve) => server.close(resolve));
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test("phones register and unregister their push token", { skip }, async () => {
  const first = await signUp("push-one@example.com", "9876500001");
  const second = await signUp("push-two@example.com", "9876500002");

  assert.equal((await request("POST", "/notifications/mobile-push/register", { token: TOKEN_A })).status, 401, "needs sign-in");
  assert.equal((await request("POST", "/notifications/mobile-push/register", { token: "not-a-token" }, first.token)).status, 400);

  const registered = await request("POST", "/notifications/mobile-push/register", { token: TOKEN_A, platform: "android" }, first.token);
  assert.equal(registered.status, 201);
  assert.equal(await MobilePushToken.countDocuments({ token: TOKEN_A, user: first.user._id }), 1);

  // Signing in as someone else on the same phone moves the token to them.
  await request("POST", "/notifications/mobile-push/register", { token: TOKEN_A }, second.token);
  const moved = await MobilePushToken.findOne({ token: TOKEN_A }).lean();
  assert.equal(String(moved.user), String(second.user._id));
  assert.equal(await MobilePushToken.countDocuments({ token: TOKEN_A }), 1);

  // Only the current owner can remove it.
  await request("POST", "/notifications/mobile-push/unregister", { token: TOKEN_A }, first.token);
  assert.equal(await MobilePushToken.countDocuments({ token: TOKEN_A }), 1);
  await request("POST", "/notifications/mobile-push/unregister", { token: TOKEN_A }, second.token);
  assert.equal(await MobilePushToken.countDocuments({ token: TOKEN_A }), 0);

  // The website's browser push endpoints are unchanged.
  assert.equal((await request("GET", "/notifications/push/config")).status, 200);
});

test("sends to every phone of the user and forgets uninstalled ones", { skip }, async () => {
  const user = new mongoose.Types.ObjectId();
  await MobilePushToken.create([{ user, token: TOKEN_A }, { user, token: TOKEN_B }]);

  const realFetch = globalThis.fetch;
  const previousEnv = process.env.NODE_ENV;
  const sent = [];
  globalThis.fetch = async (url, options) => {
    sent.push({ url, messages: JSON.parse(options.body) });
    return {
      ok: true,
      json: async () => ({ data: [{ status: "ok", id: "1" }, { status: "error", details: { error: "DeviceNotRegistered" } }] }),
    };
  };
  process.env.NODE_ENV = "production-like";
  try {
    await sendMobilePush([String(user)], { title: "Order accepted", body: "On its way", link: "/my-orders/1", type: "order.accepted" });
  } finally {
    globalThis.fetch = realFetch;
    process.env.NODE_ENV = previousEnv;
  }

  assert.equal(sent.length, 1);
  assert.equal(sent[0].url, "https://exp.host/--/api/v2/push/send");
  assert.deepEqual(sent[0].messages.map((message) => message.to).sort(), [TOKEN_A, TOKEN_B]);
  assert.equal(sent[0].messages[0].title, "Order accepted");
  assert.deepEqual(sent[0].messages[0].data, { link: "/my-orders/1", type: "order.accepted" });
  const left = await MobilePushToken.find({ user }).lean();
  assert.equal(left.length, 1, "the uninstalled phone's token is removed");
});

test("does nothing in tests or when turned off", { skip }, async () => {
  const user = new mongoose.Types.ObjectId();
  await MobilePushToken.create({ user, token: "ExponentPushToken[cccccccccccccccccccccc]" });
  const realFetch = globalThis.fetch;
  let called = false;
  globalThis.fetch = async () => {
    called = true;
    return { ok: true, json: async () => ({}) };
  };
  try {
    await sendMobilePush([String(user)], { title: "x" }); // NODE_ENV is "test"
  } finally {
    globalThis.fetch = realFetch;
  }
  assert.equal(called, false);
});
