import fs from "node:fs";
import zlib from "node:zlib";

// Reads a CSV file row by row without loading it all into memory (the medicine
// dataset is ~350 MB). Handles quoted fields, "" escapes and line breaks inside quotes.
// Yields one object per row, keyed by the header names.
export async function* readCsv(file) {
  let field = "";
  let row = [];
  let inQuotes = false;
  let header = null;
  let pendingQuote = false; // a quote ended a chunk; the next chunk decides if it was "" or a close

  const finishRow = function* () {
    row.push(field);
    field = "";
    if (!header) header = row.map((name) => name.replace(/^﻿/, "").trim());
    else if (row.length > 1 || row[0] !== "") yield Object.fromEntries(header.map((name, index) => [name, row[index] ?? ""]));
    row = [];
  };

  // Gzipped files (.csv.gz) are decompressed on the fly.
  const source = file.endsWith(".gz")
    ? fs.createReadStream(file).pipe(zlib.createGunzip()).setEncoding("utf8")
    : fs.createReadStream(file, { encoding: "utf8" });
  for await (const chunk of source) {
    for (let i = 0; i < chunk.length; i += 1) {
      const char = chunk[i];
      if (pendingQuote) {
        pendingQuote = false;
        if (char === '"') { field += '"'; continue; }
        inQuotes = false;
      }
      if (inQuotes) {
        if (char === '"') {
          if (i + 1 === chunk.length) pendingQuote = true;
          else if (chunk[i + 1] === '"') { field += '"'; i += 1; }
          else inQuotes = false;
        } else {
          field += char;
        }
      } else if (char === '"') {
        inQuotes = true;
      } else if (char === ",") {
        row.push(field);
        field = "";
      } else if (char === "\n") {
        yield* finishRow();
      } else if (char !== "\r") {
        field += char;
      }
    }
  }
  if (pendingQuote) inQuotes = false;
  if (field !== "" || row.length) yield* finishRow();
}
