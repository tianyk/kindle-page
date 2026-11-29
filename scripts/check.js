#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");

const PROJECT_ROOT = path.resolve(__dirname, "..");
const PUBLIC_MODE = !process.env.LIBRARY_DIR;
const ROOT = PUBLIC_MODE ? PROJECT_ROOT : path.resolve(process.env.LIBRARY_DIR);
const BOOKS_DIR = path.join(ROOT, "books");
const COVERS_DIR = path.join(ROOT, "covers");
const BOOKS_JSON = path.join(ROOT, "books.json");
const MANIFEST_JSON = path.join(ROOT, "manifest.json");
const SUPPORTED = new Set([".azw3", ".mobi", ".pdf", ".txt"]);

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

function checkBooks(books, source) {
  if (!Array.isArray(books)) {
    fail(`${source} must be an array`);
    return;
  }
  const seenFiles = new Set();
  const seenTitles = new Set();

  books.forEach((book, index) => {
    const prefix = `${source}[${index}]`;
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

    const ext = path.extname(book.file).toLowerCase();
    if (!SUPPORTED.has(ext)) {
      fail(`${prefix}.file has unsupported extension: ${ext || "(none)"}`);
    }
    if (seenFiles.has(book.file)) {
      fail(`${prefix}.file is duplicated: ${book.file}`);
    }
    seenFiles.add(book.file);
    if (book.title && seenTitles.has(book.title)) {
      warn(`${prefix}.title is duplicated: ${book.title}`);
    }
    if (book.title) seenTitles.add(book.title);

    const bookPath = path.join(BOOKS_DIR, book.file);
    if (!fs.existsSync(bookPath)) {
      fail(`${prefix}.file does not exist: books/${book.file}`);
    }
    const coverPath = path.join(COVERS_DIR, book.cover);
    if (!fs.existsSync(coverPath)) {
      warn(`${prefix}.cover does not exist: covers/${book.cover}`);
    }
  });
}

function checkPublicTree() {
  for (const dir of [BOOKS_DIR, COVERS_DIR]) {
    if (!fs.existsSync(dir)) {
      fail(`missing directory: ${path.relative(PROJECT_ROOT, dir)}`);
      continue;
    }
    const files = fs
      .readdirSync(dir)
      .filter((name) => name !== ".gitkeep");
    if (files.length) {
      fail(
        `public repo must not contain book/cover files: ${path.relative(
          PROJECT_ROOT,
          dir
        )}/${files[0]}`
      );
    }
  }
  if (fs.existsSync(MANIFEST_JSON)) {
    fail("public repo must not contain manifest.json");
  }
  if (fs.existsSync(BOOKS_JSON)) {
    try {
      const books = JSON.parse(fs.readFileSync(BOOKS_JSON, "utf8"));
      if (Array.isArray(books) && books.length) {
        fail("public repo books.json must be empty");
      }
    } catch {
      // readJson already reports parse errors.
    }
  }
}

function main() {
  console.log(
    `Checking ${PUBLIC_MODE ? "public repo" : "private library"}: ${ROOT}`
  );

  if (!fs.existsSync(ROOT)) {
    fail(`library directory not found: ${ROOT}`);
  }

  const books = readJson(BOOKS_JSON, "books.json");
  if (books) checkBooks(books, "books.json");

  if (!PUBLIC_MODE && fs.existsSync(MANIFEST_JSON)) {
    const manifest = readJson(MANIFEST_JSON, "manifest.json");
    if (manifest) checkBooks(manifest, "manifest.json");
  }

  if (PUBLIC_MODE) checkPublicTree();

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
