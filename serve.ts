// serve.ts — tiny static server for Bloom & Bramble (Node standard library
// only). Serves game/ on http://localhost:8080 so the duel can be played
// exactly as the grader's static hosting would serve it. No dependencies,
// no network beyond the loopback listener.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const gameDir = fileURLToPath(new URL('./game/', import.meta.url));
const port = Number(process.env.PORT) || 8080;

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
};

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', 'http://localhost');
    let path = decodeURIComponent(url.pathname);
    if (path === '/') path = '/index.html';
    // Resolve inside game/ and refuse anything that climbs out of it.
    const filePath = normalize(join(gameDir, path));
    if (!filePath.startsWith(gameDir)) {
      res.writeHead(403, { 'content-type': 'text/plain' });
      res.end('403 — outside the garden');
      return;
    }
    const body = await readFile(filePath);
    res.writeHead(200, {
      'content-type': MIME_TYPES[extname(filePath)] ?? 'application/octet-stream',
      'cache-control': 'no-store',
    });
    res.end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('404 — no such bed in this garden');
  }
});

server.listen(port, () => {
  console.log(`Bloom & Bramble at http://localhost:${port}  (Ctrl+C to stop)`);
});
