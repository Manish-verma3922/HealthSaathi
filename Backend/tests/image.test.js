import test from "node:test";
import assert from "node:assert/strict";
import { validateProfileImage } from "../utils/image.js";

test("accepts small image data URLs and an empty value", () => {
  assert.equal(validateProfileImage("data:image/jpeg;base64,/9j/4AAQSkZJRg=="), "");
  assert.equal(validateProfileImage(""), "");
});

test("rejects non-image values and oversized images", () => {
  assert.match(validateProfileImage("https://example.com/photo.jpg"), /JPG, PNG or WebP/);
  assert.match(validateProfileImage("data:text/html;base64,PHNjcmlwdD4="), /JPG, PNG or WebP/);
  assert.match(validateProfileImage(`data:image/png;base64,${"A".repeat(400_000)}`), /too large/);
});
