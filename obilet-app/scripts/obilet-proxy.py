#!/usr/bin/env python3
"""Local reverse proxy for obilet upstreams, fronted by curl_cffi.

Node cannot pass Cloudflare on these hosts: `undici` reaches them with a JA3
that Cloudflare flags, so `v2-api.obilet.com` *and* `www.obilet.com` both answer
`403 Just a moment...` even through a working SOCKS5 proxy. curl_cffi replays a
real Safari-iOS handshake, which passes.

Point the app at this with `OBILET_BRIDGE_URL=http://127.0.0.1:8787` and it stops
needing its own TLS pinning or proxy pool.

Routes (mirroring the upstream paths verbatim, auth injected here):
  POST /api/<path...>      -> https://v2-api.obilet.com/api/<path...>
  POST /json/sefer/<id>    -> https://www.obilet.com/json/sefer/<id>

Proxies are read from proxy.txt (host:port:user:pass per line) and rotated on
failure; direct is tried first. Run:  python3 scripts/obilet-proxy.py
"""
import json
import os
import pathlib
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from itertools import cycle

from curl_cffi import requests

ROOT = pathlib.Path(__file__).resolve().parent.parent
PORT = int(os.environ.get('OBILET_BRIDGE_PORT', '8787'))
API = 'https://v2-api.obilet.com/api'
WEB = 'https://www.obilet.com'
IMPERSONATE = 'safari_ios'


def _load_env() -> dict:
    env = {}
    for path in (ROOT / '.env', ROOT / '.env.local'):
        if not path.exists():
            continue
        for line in path.read_text().splitlines():
            line = line.strip()
            if line and not line.startswith('#') and '=' in line:
                k, v = line.split('=', 1)
                env.setdefault(k.strip(), v.strip().strip('"').strip("'"))
    env.update({k: v for k, v in os.environ.items() if k.startswith('OBILET_')})
    return env


ENV = _load_env()
TOKEN = ENV.get('OBILET_API_TOKEN', '')
UA = ('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 '
      '(KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1')


def _headers() -> dict:
    return {
        'x-requested-with': 'XMLHttpRequest',
        'content-type': 'application/json',
        'accept': 'application/json',
        'accept-language': 'tr-TR,tr;q=0.9,en;q=0.8',
        'origin': WEB,
        'referer': f'{WEB}/',
        'user-agent': UA,
        'authorization': f'Basic {TOKEN}',
    }


def _proxies() -> list:
    path = ROOT / 'proxy.txt'
    out = [None]
    if not path.exists():
        return out
    for line in path.read_text().splitlines():
        p = line.strip().split(':')
        if len(p) == 4:
            host, port, user, pw = p
            url = f'socks5://{user}:{pw}@{host}:{port}'
            out.append({'http': url, 'https': url})
    return out


POOL = _proxies()
_lock = threading.Lock()
_order = cycle(range(len(POOL)))


def forward(url: str, body: bytes) -> tuple:
    """Try the direct route then every proxy; return (status, content-type, body)."""
    with _lock:
        start = next(_order)
    for step in range(len(POOL)):
        proxy = POOL[(start + step) % len(POOL)]
        try:
            r = requests.post(url, headers=_headers(), data=body, impersonate=IMPERSONATE,
                              timeout=30, proxies=proxy, allow_redirects=True)
            if r.status_code == 200 and r.text.lstrip().startswith('{'):
                return 200, 'application/json', r.content
            last = (r.status_code, 'text/html', r.content[:200])
        except Exception as exc:  # proxy died, handshake reset, timeout
            last = (502, 'text/plain', f'{type(exc).__name__}: {exc}'.encode())
    return last


class Handler(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def log_message(self, fmt, *args):
        print(f'  {self.command} {self.path} -> {args[1] if len(args) > 1 else ""}', flush=True)

    def _send(self, status, ctype, payload):
        self.send_response(status)
        self.send_header('content-type', ctype)
        self.send_header('content-length', str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def do_GET(self):
        if self.path == '/health':
            return self._send(200, 'application/json',
                              json.dumps({'ok': True, 'proxies': len(POOL),
                                          'configured': bool(TOKEN)}).encode())
        self.do_POST()

    def do_POST(self):
        length = int(self.headers.get('content-length') or 0)
        body = self.rfile.read(length) if length else b'{}'
        if self.path.startswith('/api/'):
            url = f'{API}/{self.path[len("/api/"):]}'
        elif self.path.startswith('/json/sefer/'):
            url = f'{WEB}{self.path}'
        else:
            return self._send(404, 'application/json', b'{"error":"unknown-route"}')
        status, ctype, payload = forward(url, body)
        self._send(status, ctype, payload)


if __name__ == '__main__':
    print(f'obilet bridge on http://127.0.0.1:{PORT} '
          f'(proxies={len(POOL) - 1}, token={"yes" if TOKEN else "MISSING"})', flush=True)
    ThreadingHTTPServer(('127.0.0.1', PORT), Handler).serve_forever()
