// Prepares the medical books in data/books/ so Claude can read them and turn what it learns into
// training files (data/training/*/book_<name>.csv). The books themselves never go into the database.
//
//   npm run ai:books                       # read new PDFs into text parts and show progress
//   npm run ai:books -- --done <book> <n>  # mark part n of a book as learned
//   npm run ai:books -- --pages 15         # pages per part for newly read books (default 10)
//
// Text parts go to data/books/.text/<book>/part-001.txt and progress to data/books/progress.json
// (both git-ignored, like the books).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const BOOKS_DIR = path.join(here, "..", "data", "books");
const TEXT_DIR = path.join(BOOKS_DIR, ".text");
const PROGRESS_FILE = path.join(BOOKS_DIR, "progress.json");
// Fewer characters than this per page on average means the PDF is scanned images, not text.
const MIN_CHARS_PER_PAGE = 80;

const argument = (name) => {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? undefined : process.argv.slice(index + 1);
};

// "Harrison's Principles (21st ed).pdf" -> "harrisons_principles_21st_ed"
export const bookKey = (fileName) =>
  path.basename(fileName, path.extname(fileName)).toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 60) || "book";

const loadProgress = () => {
  try {
    return JSON.parse(fs.readFileSync(PROGRESS_FILE, "utf8"));
  } catch {
    return {};
  }
};
const saveProgress = (progress) => fs.writeFileSync(PROGRESS_FILE, `${JSON.stringify(progress, null, 2)}\n`);

const findPdfs = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name.startsWith(".")) return [];
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return findPdfs(full);
    return /\.pdf$/i.test(entry.name) ? [full] : [];
  });

// Text of every page, keeping line breaks where the PDF has them.
const readPdfPages = async (file) => {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const document = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(file)), verbosity: 0, useSystemFonts: true }).promise;
  const pages = [];
  for (let number = 1; number <= document.numPages; number += 1) {
    const page = await document.getPage(number);
    const content = await page.getTextContent();
    let text = "";
    for (const item of content.items) {
      text += item.str ?? "";
      if (item.hasEOL) text += "\n";
      else if (item.str && !item.str.endsWith(" ")) text += " ";
    }
    pages.push(text.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim());
    page.cleanup();
  }
  await document.destroy();
  return pages;
};

const extractBook = async (file, pagesPerPart) => {
  const key = bookKey(file);
  const pages = await readPdfPages(file);
  const totalChars = pages.reduce((sum, text) => sum + text.length, 0);
  const outDir = path.join(TEXT_DIR, key);
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  let parts = 0;
  for (let start = 0; start < pages.length; start += pagesPerPart) {
    parts += 1;
    const body = pages
      .slice(start, start + pagesPerPart)
      .map((text, offset) => `=== Page ${start + offset + 1} ===\n${text}`)
      .join("\n\n");
    fs.writeFileSync(path.join(outDir, `part-${String(parts).padStart(3, "0")}.txt`), `${body}\n`);
  }
  return { pages: pages.length, parts, scanned: totalChars / Math.max(pages.length, 1) < MIN_CHARS_PER_PAGE };
};

const relative = (file) => path.relative(process.cwd(), file).split(path.sep).join("/");

const main = async () => {
  fs.mkdirSync(BOOKS_DIR, { recursive: true });
  const progress = loadProgress();

  const done = argument("done");
  if (done) {
    const [key, part] = done;
    if (!progress[key]) throw new Error(`No book "${key}". Run npm run ai:books to see the names.`);
    const number = Number(part);
    if (!Number.isInteger(number) || number < 1 || number > progress[key].parts) throw new Error(`Part must be 1-${progress[key].parts}.`);
    progress[key].learned = [...new Set([...(progress[key].learned ?? []), number])].sort((a, b) => a - b);
    saveProgress(progress);
    console.log(`${key}: part ${number} learned (${progress[key].learned.length}/${progress[key].parts}).`);
    return;
  }

  const pagesPerPart = Number(argument("pages")?.[0] ?? 10);
  for (const file of findPdfs(BOOKS_DIR)) {
    const key = bookKey(file);
    const { size, mtimeMs } = fs.statSync(file);
    const known = progress[key];
    if (known && known.size === size && known.modified === mtimeMs) continue;
    process.stdout.write(`Reading ${path.basename(file)}… `);
    try {
      const result = await extractBook(file, pagesPerPart);
      progress[key] = { file: relative(file), size, modified: mtimeMs, ...result, learned: [] };
      console.log(`${result.pages} pages, ${result.parts} parts${result.scanned ? " (looks scanned: no text found)" : ""}`);
    } catch (error) {
      console.log(`failed: ${error.message}`);
    }
    saveProgress(progress);
  }

  const keys = Object.keys(progress).filter((key) => fs.existsSync(path.resolve(progress[key].file)) || progress[key].learned?.length);
  if (!keys.length) {
    console.log(`No books yet. Put PDF files in ${relative(BOOKS_DIR)}/ and run this again.`);
    return;
  }
  console.log("\nBooks:");
  for (const key of keys) {
    const book = progress[key];
    const learned = book.learned?.length ?? 0;
    const next = Array.from({ length: book.parts }, (_, i) => i + 1).find((n) => !book.learned?.includes(n));
    const status = book.scanned ? "scanned PDF, cannot read text" : next ? `next: ${relative(path.join(TEXT_DIR, key, `part-${String(next).padStart(3, "0")}.txt`))}` : "fully learned";
    console.log(`  ${key}  ${book.pages} pages  learned ${learned}/${book.parts}  ${status}`);
  }
};

main().catch((error) => {
  console.error("Failed:", error.message);
  process.exitCode = 1;
});
