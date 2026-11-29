#!/usr/bin/env python3
"""Tiny LAN server for a Kindle-friendly book list."""

import os
import posixpath
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.abspath(__file__))
PORT = 8000


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        self.handle_request()

    def do_HEAD(self):
        self.handle_request(head_only=True)

    def handle_request(self, head_only=False):
        path = urllib.parse.unquote(urllib.parse.urlparse(self.path).path)

        if path in ("", "/"):
            self.send_static("index.html", "text/html; charset=utf-8", head_only)
        elif path in ("/basic", "/basic.html"):
            self.send_static("basic.html", "text/html; charset=utf-8", head_only)
        elif path == "/favicon.ico":
            self.send_response(204)
            self.end_headers()
        elif path == "/health":
            body = b"ok"
            self.send_response(200)
            self.send_header("Content-Type", "text/plain")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            if not head_only:
                self.wfile.write(body)
        elif path.startswith("/covers/"):
            self.send_static(path.lstrip("/"), "image/jpeg", head_only)
        elif path.startswith("/books/"):
            self.send_static(
                path.lstrip("/"), "application/octet-stream", head_only, download=True
            )
        elif path.endswith(".html"):
            self.send_static(path.lstrip("/"), "text/html; charset=utf-8", head_only)
        else:
            self.send_error(404)

    def send_static(self, relative_path, content_type, head_only=False, download=False):
        relative_path = posixpath.normpath(relative_path)
        full_path = os.path.abspath(os.path.join(ROOT, relative_path))

        if not full_path.startswith(ROOT + os.sep) or not os.path.isfile(full_path):
            self.send_error(404)
            return

        size = os.path.getsize(full_path)
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(size))
        self.send_header("X-Content-Type-Options", "nosniff")
        if content_type.startswith("text/html"):
            self.send_header("Cache-Control", "no-store")
        else:
            self.send_header("Cache-Control", "max-age=3600")

        if download:
            filename = os.path.basename(full_path)
            ascii_name = filename.encode("ascii", "ignore").decode() or "book.bin"
            self.send_header(
                "Content-Disposition", 'attachment; filename="%s"' % ascii_name
            )

        self.end_headers()

        if head_only:
            return

        try:
            with open(full_path, "rb") as handle:
                while True:
                    chunk = handle.read(64 * 1024)
                    if not chunk:
                        break
                    self.wfile.write(chunk)
        except (BrokenPipeError, ConnectionResetError):
            # Kindle 取消下载或切换页面时很常见，忽略即可。
            pass

    def log_message(self, fmt, *args):
        print("%s - %s" % (self.address_string(), fmt % args), flush=True)


class Server(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True


if __name__ == "__main__":
    os.chdir(ROOT)
    print("Serving %s on http://0.0.0.0:%d/" % (ROOT, PORT), flush=True)
    Server(("0.0.0.0", PORT), Handler).serve_forever()
