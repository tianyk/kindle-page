#!/usr/bin/env node
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = process.env.LIBRARY_DIR
  ? path.resolve(process.env.LIBRARY_DIR)
  : __dirname;
const PORT = Number(process.env.PORT) || 8000;
const HOST = process.env.HOST || "0.0.0.0";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
};

function sendNotFound(req, res) {
  const body = Buffer.from("Not Found\n", "utf8");
  res.writeHead(404, {
    "Content-Type": "text/plain; charset=utf-8",
    "Content-Length": body.length,
    "X-Content-Type-Options": "nosniff",
  });
  res.end(req.method === "HEAD" ? undefined : body);
}

function sendFile(req, res, relativePath, options = {}) {
  // relativePath 以 / 开头；拼成绝对路径后必须仍在项目目录内。
  const filePath = path.resolve(ROOT, `.${relativePath}`);

  if (!filePath.startsWith(ROOT + path.sep) && filePath !== ROOT) {
    sendNotFound(req, res);
    return;
  }

  let stats;
  try {
    stats = fs.statSync(filePath);
  } catch {
    sendNotFound(req, res);
    return;
  }

  if (!stats.isFile()) {
    sendNotFound(req, res);
    return;
  }

  const extension = path.extname(filePath).toLowerCase();
  const contentType =
    options.contentType || MIME_TYPES[extension] || "application/octet-stream";

  const headers = {
    "Content-Type": contentType,
    "Content-Length": stats.size,
    "X-Content-Type-Options": "nosniff",
    "X-Robots-Tag": "noindex, nofollow",
    "Cache-Control": contentType.startsWith("text/html")
      ? "no-store"
      : "max-age=3600",
  };

  if (options.download) {
    const originalName = path.basename(filePath);
    const extension = path.extname(originalName);
    let asciiBase = originalName
      .slice(0, originalName.length - extension.length)
      .replace(/[^\x20-\x7E]/g, "")
      .replace(/["\\]/g, " ")
      .replace(/[^A-Za-z0-9._-]+/g, "-")
      .replace(/^-+|-+$/g, "");
    if (!asciiBase) asciiBase = "book";
    const asciiName = `${asciiBase}${extension || ".bin"}`;
    headers["Content-Disposition"] =
      `attachment; filename="${asciiName}"; ` +
      `filename*=UTF-8''${encodeURIComponent(originalName)}`;
    headers["Cache-Control"] = "no-store";
  }

  res.writeHead(200, headers);

  if (req.method === "HEAD") {
    res.end();
    return;
  }

  const stream = fs.createReadStream(filePath);
  stream.on("error", () => {
    if (!res.headersSent) {
      res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    }
    res.destroy();
  });
  res.on("close", () => stream.destroy());
  stream.pipe(res);
}

const server = http.createServer((req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { Allow: "GET, HEAD" });
    res.end("Method Not Allowed");
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  } catch {
    res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Bad Request");
    return;
  }

  if (pathname === "/" || pathname === "") {
    sendFile(req, res, "/index.html");
    return;
  }

  if (pathname === "/basic" || pathname === "/basic.html") {
    sendFile(req, res, "/basic.html");
    return;
  }

  if (pathname === "/favicon.ico") {
    res.writeHead(204);
    res.end();
    return;
  }

  if (pathname === "/health") {
    const body = Buffer.from("ok", "utf8");
    res.writeHead(200, {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Length": body.length,
    });
    res.end(req.method === "HEAD" ? undefined : body);
    return;
  }

  if (pathname.startsWith("/covers/")) {
    sendFile(req, res, pathname, { contentType: "image/jpeg" });
    return;
  }

  if (pathname.startsWith("/books/")) {
    sendFile(req, res, pathname, { download: true });
    return;
  }

  if (pathname.endsWith(".html")) {
    sendFile(req, res, pathname);
    return;
  }

  sendNotFound(req, res);
});

server.on("clientError", (error, socket) => {
  if (socket.writable) {
    socket.end("HTTP/1.1 400 Bad Request\r\n\r\n");
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Kindle library: http://${HOST}:${PORT}/`);
  console.log(`Serving ${ROOT}`);
});
