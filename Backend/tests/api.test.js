import test from "node:test";
import assert from "node:assert/strict";
import app from "../app.js";

const listen = () => new Promise((resolve) => {
  const server = app.listen(0, () => resolve(server));
});

test("health endpoint reports the database readiness state", async (context) => {
  const server = await listen();
  context.after(() => new Promise((resolve) => server.close(resolve)));

  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/health`);
  const body = await response.json();
  assert.equal(response.status, 503);
  assert.deepEqual(body, { status: "starting", database: "disconnected" });
});

test("unknown routes return a JSON 404", async (context) => {
  const server = await listen();
  context.after(() => new Promise((resolve) => server.close(resolve)));

  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/unknown`);
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), { message: "API route not found." });
});

test("protected routes reject requests without a bearer token", async (context) => {
  const server = await listen();
  context.after(() => new Promise((resolve) => server.close(resolve)));

  for (const path of ["/api/auth/me", "/api/orders", "/api/appointments"]) {
    const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`);
    assert.equal(response.status, 401, path);
  }
});
