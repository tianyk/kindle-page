#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");
const { resolveEntry } = require("./scripts/resolve");

const ROOT = process.env.LIBRARY_DIR
  ? path.resolve(process.env.LIBRARY_DIR)
  : __dirname;
const STYLES = path.join(__dirname, "styles.css");
const BOOKS_DIR = path.join(ROOT, "books");
const COVERS_DIR = path.join(ROOT, "covers");

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function humanSize(bytes) {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function build() {
  const books = JSON.parse(
    fs.readFileSync(path.join(ROOT, "books.json"), "utf8")
  );
  const css = fs.readFileSync(STYLES, "utf8");

  const rendered = [];
  const pending = [];
  const rows = [];
  const basicRows = [];

  for (const book of books) {
    const resolved = resolveEntry(book, BOOKS_DIR);

    if (!resolved.supported) {
      throw new Error(
        `Unsupported format ${resolved.extension} for ${book.file}. ` +
          "Use EPUB/MOBI/AZW/AZW3/PDF/TXT."
      );
    }

    if (!resolved.sourceExists) {
      throw new Error(`Missing book source: ${book.file}`);
    }

    if (!resolved.available) {
      if (!resolved.needsConversion) {
        throw new Error(`Missing final file: ${resolved.output}`);
      }
      pending.push(book);
      continue;
    }

    const size = humanSize(fs.statSync(resolved.outputPath).size);
    const href = `books/${encodeURIComponent(resolved.output)}`;
    const coverPath = path.join(COVERS_DIR, book.cover);

    const cover = fs.existsSync(coverPath)
      ? `<img src="covers/${encodeURIComponent(book.cover)}" alt="${escapeHtml(
          book.title
        )}">`
      : '<div class="no-cover">书</div>';

    rows.push(`
    <tr>
      <td class="cover"><a href="${href}" download>${cover}</a></td>
      <td class="info">
        <p class="title"><a href="${href}" download>${escapeHtml(
      book.title
    )}</a></p>
        <p class="author">${escapeHtml(book.author)} · ${size}</p>
      </td>
      <td class="action"><a class="download" href="${href}" download>下载</a></td>
    </tr>`);

    basicRows.push(
      `<li><a href="${href}" download>${escapeHtml(book.title)}</a> — ` +
        `${escapeHtml(book.author)} · ${size}</li>`
    );
    rendered.push(book);
  }

  const pendingNote = pending.length ? ` · ${pending.length} 待转换` : "";
  const emptyState =
    rendered.length === 0
      ? pending.length
        ? `<p class="empty">有 ${pending.length} 本书待转换。运行 pnpm convert，或让 GitHub Actions 转换后再刷新。</p>`
        : '<p class="empty">还没有书。把 EPUB / AZW3 / PDF / TXT 放进 books/，在 books.json 里添加书目，然后运行 pnpm build。</p>'
      : "";
  const basicContent =
    rendered.length === 0
      ? "<p>还没有可下载的书。</p>"
      : `<ul>${basicRows.join("\n")}</ul>`;

  const page = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>书库</title>
<style>${css}</style>
</head>
<body>
<div class="wrap">
<div class="header"><h1>书库</h1><span class="count">${rendered.length} 本${pendingNote}</span></div>
<table class="books">${rows.join("")}
</table>${emptyState}
</div>
</body>
</html>
`;

  const basicPage = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>书库</title>
</head>
<body>
<h1>书库</h1>
<p>如果上面的页面显示不正常，可以用这个纯文字版本。</p>
${basicContent}
</body>
</html>
`;

  fs.writeFileSync(path.join(ROOT, "index.html"), page, "utf8");
  fs.writeFileSync(path.join(ROOT, "basic.html"), basicPage, "utf8");

  console.log(
    `Built index.html and basic.html with ${rendered.length}/${books.length} books in ${ROOT}`
  );
  if (pending.length) {
    console.warn(
      `Pending conversion: ${pending.map((book) => book.file).join(", ")}`
    );
  }
}

try {
  build();
} catch (error) {
  console.error(`Build failed: ${error.message}`);
  process.exit(1);
}
