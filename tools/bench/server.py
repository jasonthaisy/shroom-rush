"""Serves one side of the comparison; pages POST their results and pictures back into the served folder."""
import http.server, base64, sys
class H(http.server.SimpleHTTPRequestHandler):
    def do_POST(s):
        b = s.rfile.read(int(s.headers['Content-Length'])); n = s.path.strip('/').replace('/', '_')
        if not n.endswith(('.png', '.json')): s.send_error(400); return
        open(n, 'wb').write(base64.b64decode(b.split(b',')[1]) if n.endswith('.png') else b); s.send_response(200); s.end_headers()
    def end_headers(s): s.send_header('Cache-Control', 'no-store'); super().end_headers()
    def log_message(s, *a): pass
class S(http.server.ThreadingHTTPServer): request_queue_size = 128   # the default of 5 drops script files, which looks like the game hanging at load
S(('127.0.0.1', int(sys.argv[1])), H).serve_forever()
