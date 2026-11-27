import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { readCsv } from "../ai-assistant/services/csv.js";
import {
  cleanSymptom, compositionKey, genericDescription, parseComposition, parseInteractions, parsePrice, usesFromDescription,
} from "../ai-assistant/services/medicineData.js";

const SAMPLE = 'name,desc\r\nA,"one, two"\r\nB,"say ""hi""\nnext line"\nC,plain\n';
const EXPECTED = [
  { name: "A", desc: "one, two" },
  { name: "B", desc: 'say "hi"\nnext line' },
  { name: "C", desc: "plain" },
];

const readAll = async (file) => {
  const rows = [];
  for await (const row of readCsv(file)) rows.push(row);
  return rows;
};

test("CSV reader handles quotes, escaped quotes and line breaks, plain or gzipped", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "csv-"));
  fs.writeFileSync(path.join(dir, "sample.csv"), SAMPLE);
  fs.writeFileSync(path.join(dir, "sample.csv.gz"), zlib.gzipSync(SAMPLE));
  assert.deepEqual(await readAll(path.join(dir, "sample.csv")), EXPECTED);
  assert.deepEqual(await readAll(path.join(dir, "sample.csv.gz")), EXPECTED);
});

test("medicine and disease fields are cleaned", () => {
  const salts = parseComposition("Amoxycillin  (500mg) +  Clavulanic Acid (125 mg)");
  assert.deepEqual(salts, [
    { name: "Amoxycillin", key: "amoxycillin", strength: "500mg" },
    { name: "Clavulanic Acid", key: "clavulanic acid", strength: "125mg" },
  ]);
  assert.equal(compositionKey(salts), "amoxycillin 500mg + clavulanic acid 125mg");
  assert.equal(parsePrice("₹1,133.935"), 1133.94);
  assert.deepEqual(
    parseInteractions('{"drug": ["Citalopram"], "brand": [" Celexa"], "effect": ["SERIOUS"]}'),
    [{ drug: "Citalopram", brands: "Celexa", severity: "SERIOUS" }],
  );
  assert.deepEqual(parseInteractions("not json"), []);
  assert.equal(usesFromDescription("Dolo is used to treat fever and mild pain. It works fast."), "treat fever and mild pain");
  assert.equal(
    genericDescription("Dolo 650 Tablet is a medicine used to relieve pain.It works fast.", "Dolo 650 Tablet"),
    "This medicine is used to relieve pain. It works fast.",
  );
  assert.equal(cleanSymptom(" dischromic__patches"), "dischromic patches");
});
