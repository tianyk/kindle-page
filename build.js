#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = process.env.LIBRARY_DIR
  ? path.resolve(process.env.LIBRARY_DIR)
  : __dirname;
const STYLES = path.join(__dirname, "styles.css");
const BOOKS_DIR = path.join(ROOT, "books");
const COVERS_DIR = path.join(ROOT, "covers");

// Kindle 原生支持的 sideload 格式。EPUB 需要先转成 AZW3。
const SUPPORTED_EXTENSIONS = new Set([".azw3", ".mobi", ".pdf", ".txt"]);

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

  const rows = [];
  const basicRows = [];

  for (const book of books) {
    const bookPath = path.join(BOOKS_DIR, book.file);

    if (!fs.existsSync(bookPath)) {
      throw new Error(`Missing book file: ${book.file}`);
    }

    const extension = path.extname(book.file).toLowerCase();
    if (!SUPPORTED_EXTENSIONS.has(extension)) {
      throw new Error(
        `Unsupported format ${extension} for ${book.file}. ` +
          "Kindle needs AZW3/MOBI/PDF/TXT."
      );
    }

    const size = humanSize(fs.statSync(bookPath).size);
    const href = `books/${encodeURIComponent(book.file)}`;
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
  }

  const emptyState =
    books.length === 0
      ? '<p class="empty">还没有书。把 AZW3 / PDF / TXT 放进 books/，在 books.json 里添加书目，然后运行 pnpm build。</p>'
      : "";
  const basicContent =
    books.length === 0
      ? "<p>还没有书。</p>"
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
<div class="header"><h1>书库</h1><span class="count">${books.length} 本</span></div>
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
    `Built index.html and basic.html with ${books.length} books in ${ROOT}`
  );
}

try {
  build();
} catch (error) {
  console.error(`Build failed: ${error.message}`);
  process.exit(1);
}
