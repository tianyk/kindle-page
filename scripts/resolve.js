"use strict";

const fs = require("fs");
const path = require("path");

const CONVERTIBLE = new Set([".epub", ".azw", ".azw3", ".pdf"]);
const FINAL = new Set([".mobi", ".txt"]);

function outputName(file) {
  const extension = path.extname(file).toLowerCase();
  if (CONVERTIBLE.has(extension)) {
    return `${file.slice(0, -extension.length)}.mobi`;
  }
  return file;
}

function resolveEntry(entry, booksDir) {
  const source = entry.file;
  const extension = path.extname(source).toLowerCase();
  const supported = CONVERTIBLE.has(extension) || FINAL.has(extension);
  const output = entry.output || outputName(source);
  const outputExtension = path.extname(output).toLowerCase();
  const needsConversion =
    CONVERTIBLE.has(extension) ||
    (outputExtension === ".mobi" && extension !== ".mobi");
  const sourcePath = path.join(booksDir, source);
  const outputPath = path.join(booksDir, output);
  const sourceExists = fs.existsSync(sourcePath);
  const outputExists = fs.existsSync(outputPath);
  const sourceMtime = sourceExists ? fs.statSync(sourcePath).mtimeMs : 0;
  const outputMtime = outputExists ? fs.statSync(outputPath).mtimeMs : 0;

  return {
    source,
    extension,
    supported,
    needsConversion,
    output,
    sourcePath,
    outputPath,
    sourceExists,
    outputExists,
    sourceMtime,
    outputMtime,
    available: outputExists,
  };
}

module.exports = {
  CONVERTIBLE,
  FINAL,
  outputName,
  resolveEntry,
};
