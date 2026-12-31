// Serveur statique minimal, sous /atelier-de-croquis/ comme GitHub Pages. Aucune logique applicative.
import { createServer } from 'node:http'; import { readFile, stat } from 'node:fs/promises'; import { join, normalize, extname } from 'node:path'; import { gzipSync } from 'node:zlib';
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' }, B = '/atelier-de-croquis/', D = new URL('../dist/', import.meta.url).pathname, Z = new Map();
createServer(async (q, r) => {
  let u; try { u = decodeURIComponent(new URL(q.url, 'http://x').pathname); } catch { r.writeHead(400); return r.end(); } if (!u.startsWith(B)) { r.writeHead(u === '/' ? 200 : 404); return r.end(); }
  const f = join(D, normalize('/' + (u.slice(B.length) || 'index.html'))), x = extname(f);
  try { // étiquette et compression, comme GitHub Pages
    const s = await stat(f), tag = `"${s.size.toString(16)}-${Math.round(s.mtimeMs).toString(16)}"`, h = { 'content-type': T[x] || 'application/octet-stream', etag: tag, 'cache-control': 'max-age=600' }; if (q.headers['if-none-match'] === tag) { r.writeHead(304, h); return r.end(); } let b = await readFile(f);
    if (/gzip/.test(q.headers['accept-encoding'] || '') && /\.(html|js|mjs|css|json|wasm|svg|webmanifest)$/.test(f)) { const k = f + tag; if (!Z.has(k)) Z.set(k, gzipSync(b)); b = Z.get(k); h['content-encoding'] = 'gzip'; h.vary = 'accept-encoding'; }
    r.writeHead(200, { ...h, 'content-length': b.length }); r.end(b);
  } catch { r.writeHead(404); r.end(); }
}).listen(+process.argv[2] || 4173);
