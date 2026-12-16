import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';

const root = new URL('../', import.meta.url);
const types = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.png', 'image/png'],
  ['.webp', 'image/webp'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.svg', 'image/svg+xml'],
  ['.woff2', 'font/woff2'],
  ['.js', 'text/javascript; charset=utf-8'],
]);

const server = createServer(async (request, response) => {
  const path = request.url?.split('?')[0];
  const file = path === '/' ? 'index.html' : path?.slice(1);
  const allowed = file && (
    ['index.html', 'style.css'].includes(file) ||
    /^assets\/(?:[\w-]+\/)*[\w-]+\.[a-z0-9]+$/i.test(file)
  );
  const type = allowed && types.get(extname(file).toLowerCase());
  if (!type || !['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(404).end();
    return;
  }

  try {
    const data = await readFile(new URL(file, root));
    response.writeHead(200, {
      'Content-Type': type,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    }).end(request.method === 'HEAD' ? undefined : data);
  } catch {
    response.writeHead(404).end();
  }
});

server.listen(4177, '127.0.0.1', () => {
  console.log('Vista previa de OHANA WEB en http://127.0.0.1:4177/');
});

