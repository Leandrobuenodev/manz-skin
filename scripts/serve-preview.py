from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
from urllib.parse import urlsplit


ROOT = Path(__file__).resolve().parents[1]
PREVIEW_ROOT = ROOT / 'preview-dist'
PORT = int(os.environ.get('PORT', '8001'))


class PreviewHandler(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        '.woff2': 'font/woff2',
    }

    def end_headers(self):
        request_path = urlsplit(self.path).path
        if request_path.endswith('/') or Path(request_path).suffix in {'.html', '.css', '.js', '.json'}:
            self.send_header('Cache-Control', 'no-store, max-age=0')
            self.send_header('Pragma', 'no-cache')
            self.send_header('Expires', '0')
        super().end_headers()


class PreviewServer(ThreadingHTTPServer):
    request_queue_size = 128
    daemon_threads = True


if not (PREVIEW_ROOT / 'index.html').is_file():
    raise SystemExit('PrÃ©via ainda nÃ£o foi compilada. Execute `npm run preview:build` antes de iniciar o servidor.')

with PreviewServer(
    ('127.0.0.1', PORT),
    lambda *args, **kwargs: PreviewHandler(*args, directory=str(PREVIEW_ROOT), **kwargs),
) as server:
    print(f'Manz Skin preview: http://127.0.0.1:{PORT}/')
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
