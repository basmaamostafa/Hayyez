import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { gzipSync } from 'node:zlib';

const types = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.webp':'image/webp','.mp4':'video/mp4','.json':'application/json','.jpg':'image/jpeg'};
const compressible = new Set(['.html','.css','.js','.svg']);
const longCache = new Set(['.woff2','.webp','.png','.svg']);
http.createServer(async (req,res) => {
  try {
    const path = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    if (!/^\/([\w-]+\.html|(?:assets|css|js|vendor|parts|pages|brand)\/[\w./-]*)?$/.test(path) || path.includes('..')) throw Error();
    const file = path.endsWith('/') ? path + 'index.html' : path;
    const ext = extname(file);
    let data = await readFile(new URL('.' + file, import.meta.url));
    const headers = {'Content-Type':types[ext] || 'application/octet-stream',
      'Cache-Control': longCache.has(ext) ? 'public, max-age=604800' : (ext === '.html' ? 'no-cache' : 'public, max-age=3600')};
    if (compressible.has(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] || '') && data.length > 1024) {
      data = gzipSync(data, {level:6}); headers['Content-Encoding'] = 'gzip'; headers['Vary'] = 'Accept-Encoding';
    }
    headers['Content-Length'] = data.length;
    res.writeHead(200, headers);
    res.end(data);
  } catch { res.writeHead(404).end(); }
}).listen(5173,'127.0.0.1',()=>console.log('HAYYEZ · http://localhost:5173'));
