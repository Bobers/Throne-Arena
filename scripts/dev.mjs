// Local server: the site plus the handshake function, with memory standing in for Vercel's cache.
import http from 'node:http'; import fs from 'node:fs/promises'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { read, write } from '../lib/signal.mjs'; import { versionFile } from './version.mjs';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public'), mem = new Map();
const cache = { get: async k => { const e = mem.get(k); return e && e.x > Date.now() ? e.v : null; }, set: async (k, v, o) => void mem.set(k, { v, x: Date.now() + o.ttl * 1000 }) };
const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }, port = +process.env.PORT || 3000;
http.createServer(async (q, r) => {
  try {
    const u = new URL(q.url, `http://localhost:${port}`);
    if (u.pathname === '/api/signal') {
      let body; if (q.method === 'POST') { body = ''; for await (const c of q) body += c; }
      const a = await (q.method === 'POST' ? write : read)(new Request(u, { method: q.method, body }), cache);
      r.writeHead(a.status, Object.fromEntries(a.headers)); return r.end(await a.text());
    }
    if (u.pathname === '/version.js') { r.writeHead(200, { 'content-type': 'text/javascript' }); return r.end(versionFile(process.env)); }
    const f = path.join(root, path.normalize(u.pathname === '/' ? '/index.html' : u.pathname)); if (!f.startsWith(root)) throw 0;
    const d = await fs.readFile(f); r.writeHead(200, { 'content-type': type[path.extname(f)] || 'application/octet-stream' }); r.end(d);
  } catch { r.writeHead(404); r.end('Not found'); }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
