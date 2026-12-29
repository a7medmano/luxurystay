// A static server for a built Angular app, with the SPA fallback the host applies:
// any path that is not a file answers with index.html, so /trips boots the router.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const root = process.argv[2];
const port = Number(process.argv[3] || 4313);
if (!root) {
  console.error('usage: node e2e/serve.mjs <dist-dir> [port]');
  process.exit(2);
}

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

const send = (res, code, body, type) => {
  res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' });
  res.end(body);
};

createServer(async (req, res) => {
  const url = decodeURIComponent((req.url || '/').split('?')[0]);
  const path = normalize(join(root, url));
  if (!path.startsWith(normalize(root))) return send(res, 403, 'forbidden', 'text/plain');
  try {
    const info = await stat(path);
    if (info.isFile()) return send(res, 200, await readFile(path), types[extname(path)] || 'application/octet-stream');
  } catch {}
  try {
    // The API is a separate service; a local run answers 404 so the app shows its own error state
    // instead of hanging on a request that never settles.
    if (url.startsWith('/api/')) return send(res, 404, '{"title":"Not found"}', 'application/json; charset=utf-8');
    return send(res, 200, await readFile(join(root, 'index.html')), 'text/html; charset=utf-8');
  } catch {
    return send(res, 404, 'not found', 'text/plain');
  }
}).listen(port, '127.0.0.1', () => console.log(`serving ${root} on http://127.0.0.1:${port}`));
