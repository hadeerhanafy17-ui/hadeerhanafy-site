#!/usr/bin/env python3
"""Local static server that sends the same headers as vercel.json, so CSP problems show up before a push.
Usage: python3 -I tools/serve.py . 8123   then open http://localhost:8123/  (and /ar, /projects/yoyo, /ar/projects/yoyo).
Clean URLs are emulated: /projects/yoyo serves projects/yoyo/index.html."""
import functools, http.server, json, os, sys

root, port = os.path.abspath(sys.argv[1]), int(sys.argv[2])
cfg = json.load(open(os.path.join(root, 'vercel.json'), encoding='utf-8'))
hdrs = [(h['key'], h['value']) for rule in cfg['headers'] if rule['source'] == '/(.*)' for h in rule['headers']]

class H(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        p = super().translate_path(path)
        if os.path.isdir(p) and not p.endswith(os.sep): p += os.sep
        if not os.path.exists(p) and os.path.exists(p + '.html'): return p + '.html'
        return p
    def send_head(self):
        p = self.translate_path(self.path)
        if os.path.isdir(p) and os.path.exists(os.path.join(p, 'index.html')) and not self.path.split('?')[0].endswith('/'):
            self.path = self.path.split('?')[0] + '/'          # serve the folder index directly, like Vercel cleanUrls
        return super().send_head()
    def end_headers(self):
        for k, v in hdrs: self.send_header(k, v)
        super().end_headers()
    def log_message(self, *a): pass

http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(H, directory=root)).serve_forever()
