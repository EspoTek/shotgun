# /// script
# requires-python = ">=3.12"
# ///
"""Opens the themes in a browser, with a made-up car behind them: uv run tools/preview.py [--port 8530]

/t/<theme>/…   a theme          /_sdk/…   what the app gives its pages
/_app/…, /_art/…   app icons and cover art, from tools/preview/      /settings/…   the app's settings page
"""
import argparse
import json
import mimetypes
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
ASSETS = HERE.parent / "app/src/main/assets"
PLACES = {"t": ASSETS / "themes", "_sdk": ASSETS / "sdk", "settings": ASSETS / "settings", "_app": HERE / "preview/app-icons", "_art": HERE / "preview/art"}
mimetypes.add_type("font/woff2", ".woff2")
mimetypes.add_type("text/javascript", ".js")


def themes() -> list[dict]:
    return [json.loads(f.read_text()) for f in sorted((ASSETS / "themes").glob("*/theme.json"))]


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def do_GET(self):
        path = self.path.split("?")[0]
        if path == "/":
            return self.answer(HTTPStatus.OK, "text/html; charset=utf-8", (HERE / "preview/index.html").read_bytes())
        if path == "/favicon.ico":
            return self.answer(HTTPStatus.OK, "image/svg+xml", b'<svg xmlns="http://www.w3.org/2000/svg"/>')
        if path == "/themes.json":
            return self.answer(HTTPStatus.OK, "application/json", json.dumps(themes()).encode())
        place, _, rest = path.lstrip("/").partition("/")
        if place not in PLACES:
            return self.answer(HTTPStatus.NOT_FOUND, "text/plain", b"There is nothing here.")
        file = (PLACES[place] / rest).resolve()
        if file.is_dir():
            file /= "index.html"
        if not file.is_relative_to(PLACES[place].resolve()) or not file.is_file():
            return self.answer(HTTPStatus.NOT_FOUND, "text/plain", f"No {path}".encode())
        self.answer(HTTPStatus.OK, mimetypes.guess_type(file.name)[0] or "application/octet-stream", file.read_bytes())

    def answer(self, status, kind, body):
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, form, *args):
        if args[1] != "200":
            print(form % args, flush=True)


def serve(port: int) -> ThreadingHTTPServer:
    return ThreadingHTTPServer(("127.0.0.1", port), Handler)


if __name__ == "__main__":
    ask = argparse.ArgumentParser()
    ask.add_argument("--port", type=int, default=8530)
    port = ask.parse_args().port
    print(f"http://127.0.0.1:{port}/", flush=True)
    serve(port).serve_forever()
