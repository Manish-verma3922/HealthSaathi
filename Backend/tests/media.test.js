import test from "node:test";
import assert from "node:assert/strict";
import app from "../app.js";
import { decodeDataUrl, mediaUrl } from "../utils/media.js";

const PIXEL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const fakeReq = { protocol: "http", get: () => "10.0.0.5:5000" };

test("list photos become short versioned links", () => {
  const url = mediaUrl(fakeReq, "doctor", "abc", PIXEL);
  assert.match(url, /^http:\/\/10\.0\.0\.5:5000\/api\/media\/doctor\/abc\?v=[0-9a-f]{12}$/);
  assert.equal(mediaUrl(fakeReq, "doctor", "abc", PIXEL), url, "same photo, same link");
  assert.notEqual(mediaUrl(fakeReq, "doctor", "abc", `${PIXEL.slice(0, -4)}AAA=`), url, "new photo, new link");
});

test("https links and empty photos are passed through unchanged", () => {
  assert.equal(mediaUrl(fakeReq, "medicine", "x", "https://cdn.example.com/a.png"), "https://cdn.example.com/a.png");
  assert.equal(mediaUrl(fakeReq, "medicine", "x", ""), "");
  assert.equal(mediaUrl(fakeReq, "medicine", "x", undefined), "");
});

test("PUBLIC_API_URL overrides the request host", (context) => {
  process.env.PUBLIC_API_URL = "https://api.example.com/";
  context.after(() => delete process.env.PUBLIC_API_URL);
  assert.match(mediaUrl(fakeReq, "pharmacy", "p1", PIXEL), /^https:\/\/api\.example\.com\/api\/media\/pharmacy\/p1\?v=/);
});

test("data URLs decode to their bytes and type", () => {
  const image = decodeDataUrl(PIXEL);
  assert.equal(image.type, "image/png");
  assert.equal(image.body.subarray(1, 4).toString(), "PNG");
  assert.equal(decodeDataUrl("not an image"), null);
});

test("unknown media kinds and bad ids return 404", async (context) => {
  const server = await new Promise((resolve) => {
    const started = app.listen(0, () => resolve(started));
  });
  context.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}/api/media`;
  assert.equal((await fetch(`${base}/user/507f1f77bcf86cd799439011`)).status, 404);
  assert.equal((await fetch(`${base}/doctor/not-an-id`)).status, 404);
});

test("crash reports need a source and a message", async (context) => {
  const server = await new Promise((resolve) => {
    const started = app.listen(0, () => resolve(started));
  });
  context.after(() => new Promise((resolve) => server.close(resolve)));
  const post = (body) => fetch(`http://127.0.0.1:${server.address().port}/api/client-errors`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  assert.equal((await post({ message: "boom" })).status, 400);
  assert.equal((await post({ source: "web" })).status, 400);
  assert.equal((await post({ source: "web", message: "boom" })).status, 202);
});
