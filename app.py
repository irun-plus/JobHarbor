import json
import os
import secrets
import sys
import time
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote
from jobs import Board, parse_resume, export

ROOT = Path(__file__).resolve().parent
PORT = 18273
BASE = f'http://127.0.0.1:{PORT}'
TOKEN = (os.environ.get('JOBHARBOR_TEST_TOKEN') if '--headless' in sys.argv
         and os.environ.get('JOBHARBOR_HOME') else None) or secrets.token_urlsafe(32)
ASSETS = {'/': ('index.html', 'text/html; charset=utf-8'),
          '/app.js': ('app.js', 'application/javascript'),
          '/style.css': ('style.css', 'text/css'),
          '/logo.svg': ('logo.svg','image/svg+xml')}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def send(self, value, mime='application/json', code=200):
        if not isinstance(value, bytes):
            value = json.dumps(value).encode()
        self.send_response(code)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(value)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Referrer-Policy', 'no-referrer')
        self.send_header('X-Frame-Options', 'DENY')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Content-Security-Policy',
                         "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'")
        self.end_headers()
        self.wfile.write(value)

    def do_GET(self):
        if self.headers.get('Host') != BASE[7:] or self.path not in ASSETS:
            return self.send({}, code=404)
        file, mime = ASSETS[self.path]
        self.send((ROOT/'ui'/file).read_bytes(), mime)

    def do_POST(self):
        origin = self.headers.get('Origin', BASE)
        key = self.headers.get('X-Harbor', '')
        bridge = self.path == '/collect'
        authorized = (origin == BASE and secrets.compare_digest(key.encode(), TOKEN.encode()))
        if bridge:
            authorized = (origin.startswith('chrome-extension://') and
                          secrets.compare_digest(key.encode(), self.server.pair.encode()))
        if not authorized or self.headers.get('Host') != BASE[7:]:
            return self.send({'error':'连接已失效，请重新打开软件或核对连接码'}, code=403)
        try:
            n = int(self.headers.get('Content-Length', 0))
            if n < 0 or n > 10_000_000:
                raise ValueError('文件或请求超过 10 MB')
            raw = self.rfile.read(n)
            if self.path == '/resume':
                try:
                    return self.send(parse_resume(unquote(self.headers.get('X-Name','')), raw))
                except Exception:
                    raise ValueError('未能提取文字，请使用有文本层的 PDF、DOCX 或 UTF-8 文本')
            data = json.loads(raw or b'{}')
            if bridge:
                return self.send(self.server.board.call('import', data))
            self.server.last = time.monotonic()
            if self.path == '/ping':
                return self.send({})
            if self.path == '/quit':
                self.send({})
                self.server.shutdown()
                return
            if self.path == '/export':
                jobs = self.server.board.call('state', {})['jobs']
                return self.send(export(jobs), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
            result = self.server.board.call(self.path[1:], data)
            if 'profile' in result:
                result['pair'] = self.server.pair
            self.send(result)
        except (ValueError, KeyError, TypeError, AttributeError) as err:
            self.send({'error':str(err)[:160]},code=400)
        except Exception:
            self.send({'error':'操作失败，请检查本地数据目录和文件格式'},code=500)


def run():
    data = Path(os.environ.get('JOBHARBOR_HOME') or Path(os.environ.get('LOCALAPPDATA', Path.home()))/'JobHarbor')
    data.mkdir(exist_ok=True, parents=True)
    pair = data/'pair.txt'
    if not pair.exists():
        pair.write_text(secrets.token_hex(12))
    with ThreadingHTTPServer(('127.0.0.1', PORT), Handler) as server:
        server.board = Board(data/'board.sqlite3')
        server.last = time.monotonic()
        server.pair = pair.read_text().strip()
        url = BASE + '/#' + TOKEN
        if '--headless' in sys.argv:
            if sys.stdout:
                print(url, flush=True)
        else:
            def watch():
                while time.monotonic() - server.last < 240:
                    time.sleep(10)
                server.shutdown()
            threading.Thread(target=watch, daemon=True).start()
            webbrowser.open(url)
        server.serve_forever()


if __name__ == '__main__':
    try:
        run()
    except OSError as exc:
        if os.name == 'nt' and '--headless' not in sys.argv:
            import ctypes
            ctypes.windll.user32.MessageBoxW(None,
                f'启动失败。请检查是否已在浏览器中打开职港，或端口 {PORT} 已被占用。\n{exc}', '职港 JobHarbor', 48)
        else:
            raise
