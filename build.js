#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");
const { resolveEntry } = require("./scripts/resolve");

const ROOT = __dirname;
const STYLES = path.join(__dirname, "styles.css");
const BOOKS_DIR = path.join(ROOT, "books");
const COVERS_DIR = path.join(ROOT, "covers");

const FILTERS = [
  { label: "全部", slug: "all" },
  { label: "小说", slug: "fiction" },
  { label: "技术", slug: "tech" },
  { label: "AI/数据", slug: "ai" },
  { label: "网络", slug: "network" },
  { label: "系统", slug: "system" },
  { label: "数据库", slug: "database" },
  { label: "科普/人文", slug: "nonfiction" },
  { label: "传记", slug: "biography" },
];

const collator = new Intl.Collator("zh-Hans-CN", {
  numeric: true,
  sensitivity: "base",
});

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

function tagsOf(book) {
  return Array.isArray(book.tags) ? book.tags.filter(Boolean) : [];
}

function sortBooks(books) {
  return [...books].sort((a, b) => collator.compare(a.title, b.title));
}

function filterBooks(books, filter) {
  if (filter.slug === "all") return books;
  return books.filter((book) => tagsOf(book).includes(filter.label));
}

function renderFilters(activeSlug, books) {
  return `<div class="filters">${FILTERS.filter(
    (filter) => filter.slug === "all" || filter.slug === activeSlug || filterBooks(books, filter).length > 0
  )
    .map((filter) => {
      const count = filterBooks(books, filter).length;
      const href = filter.slug === "all" ? "index.html" : `tag-${filter.slug}.html`;
      const active = filter.slug === activeSlug ? " active" : "";
      return `<a class="${active.trim()}" href="${href}">${filter.label} <small>${count}</small></a>`;
    })
    .join("")}</div>`;
}

function renderRows(books) {
  return books
    .map((book) => {
      const resolved = resolveEntry(book, BOOKS_DIR);
      const size = humanSize(fs.statSync(resolved.outputPath).size);
      const href = `books/${encodeURIComponent(resolved.output)}`;
      const coverPath = path.join(COVERS_DIR, book.cover);
      const cover = fs.existsSync(coverPath)
        ? `<img src="covers/${encodeURIComponent(book.cover)}" alt="${escapeHtml(
            book.title
          )}">`
        : '<div class="no-cover">书</div>';
      const tags = tagsOf(book).map(escapeHtml).join(" · ");

      return `
    <tr>
      <td class="cover"><a href="${href}" download>${cover}</a></td>
      <td class="info">
        <p class="title"><a href="${href}" download>${escapeHtml(
        book.title
      )}</a></p>
        <p class="author">${escapeHtml(book.author)} · ${size}</p>
        ${tags ? `<p class="tags">${tags}</p>` : ""}
      </td>
      <td class="action"><a class="download" href="${href}" download>下载</a></td>
    </tr>`;
    })
    .join("");
}

function renderPage({ filter, books, allBooks, pendingCount }) {
  const list = sortBooks(filterBooks(books, filter));
  const rows = renderRows(list);
  const pendingNote = pendingCount ? ` · ${pendingCount} 待转换` : "";
  const emptyState = list.length
    ? ""
    : `<p class="empty">${
        pendingCount
          ? `有 ${pendingCount} 本书待转换。运行 pnpm convert，或让 GitHub Actions 转换后再刷新。`
          : "这个分类暂时没有书。"
      }</p>`;

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>书库${filter.slug === "all" ? "" : ` · ${filter.label}`}</title>
<style>${fs.readFileSync(STYLES, "utf8")}</style>
</head>
<body>
<div class="wrap">
<div class="header"><h1>书库</h1><span class="count">${list.length} 本${pendingNote}</span></div>
${renderFilters(filter.slug, allBooks)}
<table class="books">${rows}
</table>${emptyState}
</div>
</body>
</html>
`;
}

function renderBasic(books) {
  const rows = sortBooks(books)
    .map((book) => {
      const resolved = resolveEntry(book, BOOKS_DIR);
      const size = humanSize(fs.statSync(resolved.outputPath).size);
      const href = `books/${encodeURIComponent(resolved.output)}`;
      const tags = tagsOf(book).join(" · ");
      return `<li><a href="${href}" download>${escapeHtml(
        book.title
      )}</a> — ${escapeHtml(book.author)} · ${size}${
        tags ? ` · ${escapeHtml(tags)}` : ""
      }</li>`;
    })
    .join("\n");

  return `<!doctype html>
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
<ul>${rows}</ul>
</body>
</html>
`;
}

function build() {
  for (const name of fs.readdirSync(ROOT)) {
    if (/^tag-.*\.html$/.test(name)) {
      fs.unlinkSync(path.join(ROOT, name));
    }
  }

  const source = JSON.parse(
    fs.readFileSync(path.join(ROOT, "books.json"), "utf8")
  );
  const books = [];
  const pending = [];

  for (const book of source) {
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
    books.push(book);
  }

  const sorted = sortBooks(books);
  const filters = FILTERS.filter(
    (filter) => filter.slug === "all" || filterBooks(sorted, filter).length
  );

  for (const filter of filters) {
    const fileName =
      filter.slug === "all" ? "index.html" : `tag-${filter.slug}.html`;
    fs.writeFileSync(
      path.join(ROOT, fileName),
      renderPage({
        filter,
        books: sorted,
        allBooks: sorted,
        pendingCount: pending.length,
      }),
      "utf8"
    );
  }

  fs.writeFileSync(path.join(ROOT, "basic.html"), renderBasic(sorted), "utf8");

  console.log(
    `Built index.html + ${filters.length - 1} tag page(s) with ${sorted.length}/${source.length} books`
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
