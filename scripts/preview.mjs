import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';

const root = new URL('../', import.meta.url);
const template = await readFile(new URL('index.html', root), 'utf8');
const metadata = JSON.parse(template.match(/<script type="application\/json" id="route-metadata">([\s\S]*?)<\/script>/)[1]);
const types = new Map([
  ['.css', 'text/css; charset=utf-8'], ['.js', 'text/javascript; charset=utf-8'],
  ['.png', 'image/png'], ['.webp', 'image/webp'], ['.jpg', 'image/jpeg'], ['.jpeg', 'image/jpeg'],
  ['.svg', 'image/svg+xml'], ['.woff2', 'font/woff2'],
]);

function escapeHtml(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
}

const server = createServer(async (request, response) => {
  if (!['GET', 'HEAD'].includes(request.method)) return response.writeHead(405).end();
  const path = request.url.split('?')[0].replace(/\/+$/, '') || '/';
  const file = path.slice(1);
  const asset = ['style.css', 'product.js', 'INICIO.png', 'FONDO%20CATALOGO.png'].includes(file)
    || /^assets\/(?:[\w-]+\/)*[\w-]+\.[a-z0-9]+$/i.test(file);
  let content;
  let type = 'text/html; charset=utf-8';
  let status = 200;

  if (asset) {
    type = types.get(extname(file).toLowerCase());
    if (!type) return response.writeHead(404).end();
    try {
      content = await readFile(new URL(file, root));
    } catch {
      return response.writeHead(404).end();
    }
  } else {
    const orderDetail = /^\/mi-cuenta\/pedidos\/[\w-]+$/.test(path);
    const page = Object.hasOwn(metadata, path) ? metadata[path] : orderDetail ? metadata['/mi-cuenta/pedidos'] : null;
    if (!page) status = 404;
    const [title, description] = page || ['Página no encontrada · OHANA', metadata['/'][1]];
    content = template.replace(/<title>[^<]*<\/title>/, () => '<title>' + escapeHtml(title) + '</title>')
      .replace(/<meta name="description" content="[^"]*">/, () => '<meta name="description" content="' + escapeHtml(description) + '">');
  }

  response.writeHead(status, {
    'Content-Type': type,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Robots-Tag': 'noindex, nofollow',
  }).end(request.method === 'HEAD' ? undefined : content);
});

server.listen(4177, '127.0.0.1', () => {
  console.log('Vista previa de OHANA WEB en http://127.0.0.1:4177/');
});
