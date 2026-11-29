#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");
const { resolveEntry } = require("./resolve");

const ROOT = path.resolve(__dirname, "..");
const BOOKS_DIR = path.join(ROOT, "books");
const COVERS_DIR = path.join(ROOT, "covers");
const BOOKS_JSON = path.join(ROOT, "books.json");
const REQUIRE_CONVERTED =
  process.env.REQUIRE_CONVERTED === "1" ||
  process.argv.includes("--require-converted");

const errors = [];
const warnings = [];

function fail(message) {
  errors.push(message);
}
function warn(message) {
  warnings.push(message);
}

function readJson(file, label) {
  if (!fs.existsSync(file)) {
    fail(`${label} not found: ${file}`);
    return null;
  }
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    fail(`${label} is not valid JSON: ${error.message}`);
    return null;
  }
}

function checkBasename(value, label) {
  if (typeof value !== "string" || !value.trim()) {
    fail(`${label} is missing`);
    return;
  }
  if (value.includes("/") || value.includes("\\")) {
    fail(`${label} must be a plain filename, got: ${value}`);
  }
  if (value.startsWith(".")) {
    fail(`${label} must not be hidden: ${value}`);
  }
}

function checkBooks(books) {
  if (!Array.isArray(books)) {
    fail("books.json must be an array");
    return;
  }

  const seenSources = new Set();
  const seenOutputs = new Set();
  const seenTitles = new Set();

  books.forEach((book, index) => {
    const prefix = `books.json[${index}]`;
    if (!book || typeof book !== "object") {
      fail(`${prefix} must be an object`);
      return;
    }

    for (const key of ["title", "author", "file", "cover"]) {
      if (typeof book[key] !== "string" || !book[key].trim()) {
        fail(`${prefix}.${key} is missing`);
      }
    }
    if (typeof book.file !== "string") return;

    checkBasename(book.file, `${prefix}.file`);
    checkBasename(book.cover, `${prefix}.cover`);
    if (book.tags !== undefined) {
      if (!Array.isArray(book.tags)) {
        fail(`${prefix}.tags must be an array`);
      } else {
        const seenTags = new Set();
        for (const tag of book.tags) {
          if (typeof tag !== "string" || !tag.trim()) {
            fail(`${prefix}.tags contains an empty/non-string tag`);
          } else if (seenTags.has(tag)) {
            warn(`${prefix}.tags duplicated: ${tag}`);
          } else {
            seenTags.add(tag);
          }
        }
        if (!book.tags.length) warn(`${prefix}.tags is empty`);
      }
    } else {
      warn(`${prefix}.tags is missing`);
    }
    if (book.output !== undefined) {
      checkBasename(book.output, `${prefix}.output`);
      if (![".mobi", ".txt"].includes(path.extname(book.output).toLowerCase())) {
        fail(`${prefix}.output must end with .mobi or .txt`);
      }
    }

    const resolved = resolveEntry(book, BOOKS_DIR);
    if (!resolved.supported) {
      fail(
        `${prefix}.file has unsupported extension: ${resolved.extension || "(none)"}`
      );
    }
    if (!resolved.sourceExists) {
      fail(`${prefix}.file does not exist: books/${book.file}`);
    }
    if (seenSources.has(book.file)) {
      fail(`${prefix}.file is duplicated: ${book.file}`);
    }
    seenSources.add(book.file);

    if (seenOutputs.has(resolved.output)) {
      fail(`${prefix} output is duplicated: ${resolved.output}`);
    }
    seenOutputs.add(resolved.output);

    if (book.title && seenTitles.has(book.title)) {
      warn(`${prefix}.title is duplicated: ${book.title}`);
    }
    if (book.title) seenTitles.add(book.title);

    if (!fs.existsSync(path.join(COVERS_DIR, book.cover))) {
      warn(`${prefix}.cover does not exist: covers/${book.cover}`);
    }

    if (!resolved.needsConversion) {
      if (!resolved.outputExists) {
        fail(`${prefix} final file does not exist: books/${resolved.output}`);
      }
      return;
    }

    if (!resolved.outputExists) {
      const message = `${prefix} is pending conversion: books/${book.file} -> books/${resolved.output}`;
      if (REQUIRE_CONVERTED) fail(message);
      else warn(message);
    } else if (resolved.outputMtime < resolved.sourceMtime) {
      const message = `${prefix} conversion may be stale: books/${resolved.output}`;
      if (REQUIRE_CONVERTED) fail(message);
      else warn(message);
    }
  });
}

function main() {
  console.log(`Checking library: ${ROOT}`);

  if (!fs.existsSync(ROOT)) {
    fail(`library directory not found: ${ROOT}`);
  }

  const books = readJson(BOOKS_JSON, "books.json");
  if (books) checkBooks(books);

  for (const message of warnings) {
    console.warn(`WARN  ${message}`);
  }
  for (const message of errors) {
    console.error(`ERROR ${message}`);
  }

  if (errors.length) {
    console.error(`\n${errors.length} error(s), ${warnings.length} warning(s)`);
    process.exit(1);
  }
  console.log(`OK (${warnings.length} warning(s))`);
}

main();
