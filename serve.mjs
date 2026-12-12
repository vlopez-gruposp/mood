// Servidor estático mínimo para previsualizar /web en local: node serve.mjs
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(new URL('.', import.meta.url)), 'web');
const port = Number(process.env.PORT || 5173);
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.webm': 'video/webm',
};

createServer(async (req, res) => {
  try {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    // Pruebas (panel ?qa): /__slow/… entrega con 4 s de retraso, /__fail/… responde 503 (sin conexión)
    if (path.startsWith('/__fail/')) { res.writeHead(503); return res.end('QA: sin conexión simulada'); }
    if (path.startsWith('/__slow/')) { await new Promise((r) => setTimeout(r, 4000)); path = path.slice(7); }
    if (path.endsWith('/')) path += 'index.html';
    const file = normalize(join(root, path));
    if (!file.startsWith(root)) { res.writeHead(403); return res.end(); }
    const s = await stat(file).catch(() => null);
    const target = s?.isFile() ? file : (s?.isDirectory() ? join(file, 'index.html') : null);
    if (!target) { res.writeHead(404); return res.end('Not found'); }
    const type = types[extname(target)] || 'application/octet-stream', data = await readFile(target);
    // Range: los videos MP4 con el índice al final solo cargan si el servidor entrega por partes
    const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
    if (m) {
      const size = data.length, a = m[1] ? Number(m[1]) : size - Number(m[2]), b = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
      res.writeHead(206, { 'Content-Type': type, 'Content-Range': `bytes ${a}-${b}/${size}`, 'Accept-Ranges': 'bytes', 'Content-Length': b - a + 1, 'Cache-Control': 'no-cache' });
      return res.end(data.subarray(a, b + 1));
    }
    res.writeHead(200, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache' });
    res.end(data);
  } catch (e) { res.writeHead(500); res.end(String(e)); }
}).listen(port, () => console.log(`MOOD web → http://localhost:${port}`));
