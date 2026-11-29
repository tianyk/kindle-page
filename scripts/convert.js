#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { spawnSync } = require("child_process");
const { resolveEntry } = require("./resolve");

const ROOT = path.resolve(__dirname, "..");
const BOOKS_DIR = path.join(ROOT, "books");
const COVERS_DIR = path.join(ROOT, "covers");
const BOOKS_JSON = path.join(ROOT, "books.json");
const CONVERSION_JSON = path.join(ROOT, "conversion.json");

const CHECK_ONLY = process.argv.includes("--check");
const REQUIRE = process.argv.includes("--require");
const FORCE = process.argv.includes("--force");
const EXIT_ON_PENDING = process.argv.includes("--exit-code");

const errors = [];
const warnings = [];
const pending = [];
const outputs = new Set();

function sha1(file) {
  const hash = crypto.createHash("sha1");
  hash.update(fs.readFileSync(file));
  return hash.digest("hex");
}

function loadConversion() {
  if (!fs.existsSync(CONVERSION_JSON)) {
    return { version: 1, books: {} };
  }
  try {
    const data = JSON.parse(fs.readFileSync(CONVERSION_JSON, "utf8"));
    return {
      version: 1,
      books: data.books && typeof data.books === "object" ? data.books : {},
    };
  } catch (error) {
    warnings.push(`conversion.json is invalid, rebuilding it: ${error.message}`);
    return { version: 1, books: {} };
  }
}

function saveConversion(data) {
  fs.writeFileSync(CONVERSION_JSON, JSON.stringify(data, null, 2) + "\n");
}

function calibreBinary() {
  return process.env.CALIBRE_BIN || "ebook-convert";
}

function hasCalibre() {
  const binary = calibreBinary();
  const result = spawnSync(binary, ["--version"], {
    encoding: "utf8",
    timeout: 30 * 1000,
  });
  return !result.error && result.status === 0;
}

function convert(book, resolved, conversion) {
  const binary = calibreBinary();
  const cover = path.join(COVERS_DIR, book.cover);
  const authors = String(book.author || "")
    .split(/、|,/)
    .map((value) => value.trim())
    .filter(Boolean)
    .join(" & ");

  const args = [
    resolved.sourcePath,
    resolved.outputPath,
    "--title",
    book.title,
    "--authors",
    authors,
    "--language",
    book.language || "zh",
    "--output-profile",
    book.outputProfile || "kindle_pw3",
  ];

  if (path.extname(resolved.outputPath).toLowerCase() === ".mobi") {
    args.push("--mobi-file-type", "new");
  }

  if (fs.existsSync(cover)) {
    args.push("--cover", cover);
  }

  console.log(`CONVERT ${book.file} -> ${resolved.output}`);
  const env = { ...process.env };
  if (process.env.CI) {
    env.QT_QPA_PLATFORM = env.QT_QPA_PLATFORM || "offscreen";
  }
  const result = spawnSync(binary, args, {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    timeout: 30 * 60 * 1000,
    env,
  });

  if (result.status !== 0) {
    errors.push(
      `conversion failed: ${book.file}\n${(result.stderr || result.stdout || "").slice(
        -2000
      )}`
    );
    return false;
  }

  if (!fs.existsSync(resolved.outputPath) || fs.statSync(resolved.outputPath).size < 1024) {
    errors.push(`conversion output missing/empty: ${resolved.output}`);
    return false;
  }

  conversion.books[book.file] = {
    output: resolved.output,
    sha1: sha1(resolved.sourcePath),
    convertedAt: new Date().toISOString(),
  };
  saveConversion(conversion);
  return true;
}

function main() {
  const books = JSON.parse(fs.readFileSync(BOOKS_JSON, "utf8"));
  const conversion = loadConversion();

  for (const book of books) {
    const resolved = resolveEntry(book, BOOKS_DIR);

    if (!resolved.supported) {
      errors.push(`unsupported source format: ${book.file}`);
      continue;
    }
    if (!resolved.sourceExists) {
      errors.push(`missing source: ${book.file}`);
      continue;
    }
    if (outputs.has(resolved.output)) {
      errors.push(`duplicate output: ${resolved.output}`);
      continue;
    }
    outputs.add(resolved.output);

    if (!resolved.needsConversion) {
      if (!resolved.outputExists) {
        errors.push(`missing final file: ${resolved.output}`);
      }
      continue;
    }

    const record = conversion.books[book.file];
    const sourceHash = sha1(resolved.sourcePath);
    const fresh =
      resolved.outputExists &&
      (!record || (record.output === resolved.output && record.sha1 === sourceHash));

    if (fresh && !FORCE) {
      if (!record) {
        conversion.books[book.file] = {
          output: resolved.output,
          sha1: sourceHash,
          convertedAt: new Date().toISOString(),
        };
        saveConversion(conversion);
      }
      continue;
    }

    pending.push(book.file);
    if (CHECK_ONLY) {
      console.log(`PENDING ${book.file} -> ${resolved.output}`);
      continue;
    }

    if (!hasCalibre()) {
      errors.push(
        `Calibre not found for ${book.file}. Install Calibre or set CALIBRE_BIN.`
      );
      continue;
    }

    if (!convert(book, resolved, conversion)) {
      continue;
    }
    pending.pop();
  }

  for (const message of warnings) {
    console.warn(`WARN  ${message}`);
  }
  for (const message of errors) {
    console.error(`ERROR ${message}`);
  }

  if (errors.length) {
    console.error(`\n${errors.length} error(s)`);
    process.exit(1);
  }
  if (REQUIRE && pending.length) {
    console.error(`\n${pending.length} book(s) still need conversion`);
    process.exit(1);
  }
  if (CHECK_ONLY && EXIT_ON_PENDING && pending.length) {
    process.exit(1);
  }

  console.log(
    pending.length
      ? `OK (${pending.length} pending conversion)`
      : "OK (all books available as MOBI/TXT)"
  );
}

main();
