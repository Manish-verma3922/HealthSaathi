import test from "node:test";
import assert from "node:assert/strict";
import { reverseGeocode } from "../utils/geocoder.js";

test("reverse geocoding builds a short label and caches nearby lookups", async (context) => {
  const calls = [];
  context.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push({ url, options });
    return new Response(JSON.stringify({
      lat: "26.8467",
      lon: "80.9462",
      display_name: "Hazratganj Chauraha, Hazratganj, Lucknow, Uttar Pradesh, 226027, India",
      address: { suburb: "Hazratganj", city: "Lucknow", state: "Uttar Pradesh", postcode: "226027" },
    }));
  });

  const place = await reverseGeocode({ latitude: 26.84671, longitude: 80.94621 });
  assert.equal(place.label, "Hazratganj, Lucknow 226027");
  assert.equal(place.city, "Lucknow");
  assert.match(calls[0].options.headers["User-Agent"], /^HealthSaathi\//);

  // Within ~100 m, the cached result is reused without another request.
  await reverseGeocode({ latitude: 26.84674, longitude: 80.94618 });
  assert.equal(calls.length, 1);
});
