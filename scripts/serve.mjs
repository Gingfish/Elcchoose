/** 零依赖本地静态服务器，并把 /api/alt-groups 转发给云函数适配器。 */

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import handler from '../functions/alt-groups.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.PORT ?? 8080);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
};

function send(res, status, body, type = 'text/plain; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(body);
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host ?? 'localhost'}`);

  if (url.pathname === '/api/alt-groups') {
    const adapted = {
      statusCode: 200,
      setHeader: (key, value) => res.setHeader(key, value),
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(payload) {
        send(res, this.statusCode, JSON.stringify(payload), MIME['.json']);
        return this;
      },
    };
    const request = { headers: req.headers, query: Object.fromEntries(url.searchParams) };
    try {
      await handler(request, adapted);
    } catch (error) {
      send(res, 500, JSON.stringify({ error: error.message }), MIME['.json']);
    }
    return;
  }

  let pathname = decodeURIComponent(url.pathname);
  if (pathname.startsWith('/functions/')) {
    send(res, 403, 'Forbidden');
    return;
  }
  if (pathname === '/') pathname = '/index.html';
  const filePath = resolve(root, pathname.replace(/^\/+/, ''));
  if (!filePath.startsWith(root)) {
    send(res, 403, 'Forbidden');
    return;
  }
  try {
    const body = await readFile(filePath);
    send(res, 200, body, MIME[extname(filePath)] ?? 'application/octet-stream');
  } catch {
    send(res, 404, 'Not Found');
  }
});

server.listen(port, () => {
  console.log(`低压配电工具站: http://localhost:${port}`);
  if (!process.env.JWT_SECRET) console.log('提示：未设置 JWT_SECRET，/api/alt-groups 将返回 401。');
});
