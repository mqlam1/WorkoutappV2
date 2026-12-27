"""Serve only the built web app on localhost, including Expo Router deep links."""
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import os
os.chdir(Path(__file__).resolve().parents[1]/'dist')
class App(SimpleHTTPRequestHandler):
    def send_head(self):
        if not Path(urlsplit(self.path).path).suffix:
            self.path='/index.html'
        return super().send_head()
if __name__ == '__main__':
    import webbrowser
    with ThreadingHTTPServer(('127.0.0.1',8765),App) as server:
        url='http://127.0.0.1:8765/'
        print(f'Tracker V2 is running at {url}  Keep this window open. Press Control-C to stop.')
        webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
