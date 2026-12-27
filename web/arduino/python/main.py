"""SophiRobot P03-B App Lab service. Only controls a dry-run reference clock."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from secrets import compare_digest, token_hex
from threading import Lock, Thread
import json
import shutil

from arduino.app_utils import App, Bridge
import profile_q
from profile_q import BOARD, DURATION_MS

MONITOR = None
if getattr(profile_q, 'IO', None):
    from io_monitor import Monitor
    MONITOR = Monitor(profile_q.IO)

WWW = Path(__file__).resolve().parent / "www"
MIME = {"index.html": "text/html; charset=utf-8", "app.js": "text/javascript; charset=utf-8",
        "style.css": "text/css; charset=utf-8", "assets/brand.svg": "image/svg+xml",
        "assets/geist.woff2": "font/woff2"}
MIME.update({f.relative_to(WWW).as_posix(): 'image/webp' for f in (WWW/'assets/scenes').glob('*.webp') if f.is_file() and not f.is_symlink()})
for ext, mime in [('jpg','image/jpeg'),('webp','image/webp'),('png','image/png')]:
    MIME.update({f.relative_to(WWW).as_posix(): mime for f in (WWW/'assets/hardware').glob('*.'+ext) if f.is_file() and not f.is_symlink()})
CODE = token_hex(6)
LOCK = Lock()
OPS = {"status": 0, "run": 1, "pause": 2, "reset": 3}


def exchange(action):
    with LOCK:
        raw = Bridge.call("p03", OPS[action], timeout=2)
        inputs = Bridge.call("p03_io", timeout=2) if MONITOR else None
    tag, ms, active, *axes = raw.split(",")
    if tag != "P03B1-" + BOARD or len(axes) != 18 or active not in ("0", "1") or not 0 <= int(ms) <= DURATION_MS:
        raise ValueError("Unexpected MCU reply")
    return dict(board=BOARD, program="P03B1", ms=int(ms), running=active == "1",
                targets=[int(x)/1_000_000 for x in axes], io=MONITOR.sample(inputs) if MONITOR else None)


class Handler(BaseHTTPRequestHandler):
    def headers_for_client(self, status, mime, length):
        self.send_response(status)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(length))
        # Optional access from the downloaded offline workbench.
        if self.headers.get("Origin") == "null":
            self.send_header("Access-Control-Allow-Origin", "null")
            self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def reply(self, status, data):
        payload = json.dumps(data).encode()
        self.headers_for_client(status, "application/json", len(payload))
        self.wfile.write(payload)

    def do_GET(self):
        name = self.path.split("?", 1)[0][1:] or "index.html"
        if name not in MIME:
            return self.send_error(404)
        path = WWW / name
        with path.open("rb") as asset:
            self.headers_for_client(200, MIME[name], path.stat().st_size)
            shutil.copyfileobj(asset, self.wfile)

    def do_OPTIONS(self):
        self.headers_for_client(204, "text/plain", 0)

    def do_POST(self):
        if self.path != "/api/q":
            return self.send_error(404)
        try:
            n = int(self.headers.get("Content-Length", "0"))
            if not 0 < n <= 512 or self.headers.get_content_type() != "application/json":
                raise ValueError
            req = json.loads(self.rfile.read(n))
            if not isinstance(req, dict) or req.get("action") not in OPS:
                raise ValueError
            key = str(req.get("code", ""))
            token = getattr(profile_q, "STUDIO_TOKEN", "")
            if not compare_digest(CODE, key) and not (token and compare_digest(token, key)):
                return self.reply(403, {"error": "pairing"})
        except (TypeError, ValueError):
            return self.reply(400, {"error": "request"})
        if req.get("board") != BOARD or req.get("program") != "P03B1":
            return self.reply(409, {"error": "profile"})
        try:
            state = exchange(req["action"])
        except Exception:
            return self.reply(503, {"error": "bridge"})
        self.reply(200, state)


if __name__ == "__main__":
    server = ThreadingHTTPServer(("0.0.0.0", 7000), Handler)
    Thread(target=server.serve_forever, daemon=True).start()
    print(f"SophiRobot P03-B / {BOARD} / port 7000 / pairing code {CODE}", flush=True)
    App.run()
