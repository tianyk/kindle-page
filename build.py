#!/usr/bin/env python3
"""Generate a clean, Kindle-friendly book list from books.json."""

import html
import json
import os

ROOT = os.path.dirname(os.path.abspath(__file__))
BOOKS_DIR = os.path.join(ROOT, "books")
COVERS_DIR = os.path.join(ROOT, "covers")

# Kindle 原生支持的 sideload 格式。EPUB 需要先转成 AZW3。
SUPPORTED_EXTENSIONS = {".azw3", ".mobi", ".pdf", ".txt"}

CSS = """
* {
  box-sizing: border-box;
}
html {
  -webkit-text-size-adjust: 100%;
}
body {
  margin: 0;
  padding: 18px 16px 40px;
  font-family: "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", Arial, sans-serif;
  color: #111;
  background: #fff;
}
.wrap {
  max-width: 640px;
  margin: 0 auto;
}
.header {
  margin: 0 0 10px;
  padding: 0 0 12px;
  border-bottom: 2px solid #111;
}
h1 {
  font-size: 24px;
  margin: 0;
  display: inline;
}
.count {
  color: #666;
  font-size: 13px;
  margin-left: 8px;
}
table.books {
  width: 100%;
  border-collapse: collapse;
}
table.books tr {
  border-bottom: 1px solid #ddd;
}
table.books td {
  padding: 16px 0;
  vertical-align: middle;
}
td.cover {
  width: 84px;
  padding-right: 14px;
}
td.cover img {
  display: block;
  width: 80px;
  height: 120px;
  border: 1px solid #ccc;
}
.no-cover {
  width: 80px;
  height: 120px;
  border: 1px solid #ccc;
  color: #777;
  font-size: 12px;
  text-align: center;
  line-height: 120px;
}
td.info {
  padding-right: 10px;
}
.title {
  font-size: 20px;
  font-weight: bold;
  line-height: 1.25;
  margin: 0 0 4px;
  word-wrap: break-word;
}
.title a {
  color: #111;
  text-decoration: none;
}
.author {
  font-size: 13px;
  color: #555;
  margin: 0;
  word-wrap: break-word;
}
td.action {
  width: 70px;
  text-align: right;
}
.download {
  display: inline-block;
  padding: 11px 15px;
  background: #111;
  color: #fff;
  text-decoration: none;
  font-size: 14px;
  border-radius: 3px;
  white-space: nowrap;
}
"""


def human_size(num_bytes):
    if num_bytes >= 1024 * 1024:
        return "%.1f MB" % (num_bytes / 1024 / 1024)
    return "%d KB" % max(1, round(num_bytes / 1024))


def main():
    with open(os.path.join(ROOT, "books.json"), encoding="utf-8") as handle:
        books = json.load(handle)

    rows = []
    basic_rows = []

    for book in books:
        book_path = os.path.join(BOOKS_DIR, book["file"])
        if not os.path.isfile(book_path):
            raise SystemExit("Missing book file: %s" % book["file"])

        extension = os.path.splitext(book["file"])[1].lower()
        if extension not in SUPPORTED_EXTENSIONS:
            raise SystemExit(
                "Unsupported format %s for %s. Kindle needs AZW3/MOBI/PDF/TXT."
                % (extension, book["file"])
            )

        size = human_size(os.path.getsize(book_path))
        href = "books/%s" % book["file"]

        cover_path = os.path.join(COVERS_DIR, book["cover"])
        if os.path.isfile(cover_path):
            cover = '<img src="covers/%s" alt="%s">' % (
                html.escape(book["cover"]),
                html.escape(book["title"]),
            )
        else:
            cover = '<div class="no-cover">书</div>'

        rows.append(
            """
    <tr>
      <td class="cover"><a href="%s" download>%s</a></td>
      <td class="info">
        <p class="title"><a href="%s" download>%s</a></p>
        <p class="author">%s · %s</p>
      </td>
      <td class="action"><a class="download" href="%s" download>下载</a></td>
    </tr>"""
            % (
                href,
                cover,
                href,
                html.escape(book["title"]),
                html.escape(book["author"]),
                size,
                href,
            )
        )

        basic_rows.append(
            '<li><a href="%s" download>%s</a> — %s · %s</li>'
            % (
                href,
                html.escape(book["title"]),
                html.escape(book["author"]),
                size,
            )
        )

    page = """<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>书库</title>
<style>%s</style>
</head>
<body>
<div class="wrap">
<div class="header"><h1>书库</h1><span class="count">%d 本</span></div>
<table class="books">%s
</table>
</div>
</body>
</html>
""" % (CSS, len(books), "".join(rows))

    basic_page = """<!doctype html>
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
<ul>%s</ul>
</body>
</html>
""" % "\n".join(basic_rows)

    with open(os.path.join(ROOT, "index.html"), "w", encoding="utf-8") as handle:
        handle.write(page)
    with open(os.path.join(ROOT, "basic.html"), "w", encoding="utf-8") as handle:
        handle.write(basic_page)

    print("Built index.html and basic.html with %d books" % len(books))


if __name__ == "__main__":
    main()
