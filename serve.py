# Red Bull Counter — no-cache dev server.
# Run this INSTEAD of `python -m http.server` so the browser always gets the
# newest files (no stale can-3d.js / index.html).  Usage:  python serve.py
import http.server, socketserver

PORT = 5599

class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

class Server(socketserver.ThreadingTCPServer):
    allow_reuse_address = True

with Server(("0.0.0.0", PORT), NoCacheHandler) as httpd:
    print("Red Bull Counter serving (no-cache) on http://localhost:%d/" % PORT)
    print("Phone on same Wi-Fi: http://<this-PC-IP>:%d/" % PORT)
    httpd.serve_forever()
