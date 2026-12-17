import { copyFile, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';

const project = new URL('../', import.meta.url);
const base = '/ohana-web/';
const original = await readFile(new URL('index.html', project), 'utf8');
const metadata = JSON.parse(original.match(/<script type="application\/json" id="route-metadata">([\s\S]*?)<\/script>/)[1]);
const assets = new Set([...original.matchAll(/\bsrc="([^"]+)"/g)].map(match => decodeURIComponent(match[1])));
assets.add('style.css');
const allowed = /^(?:style\.css|product\.js|INICIO\.png|FONDO CATALOGO\.png|assets\/(?:[\w-]+\/)*[\w-]+\.(?:png|jpe?g|webp))$/i;
for (const file of assets) {
  if (!allowed.test(file)) throw new Error('Recurso no autorizado para Pages: ' + file);
}
const output = await mkdtemp(join(tmpdir(), 'ohana-pages-'));

for (const file of assets) {
  const destination = join(output, file);
  await mkdir(dirname(destination), { recursive: true });
  const source = new URL(file, project);
  if (file.endsWith('.png')) await writeFile(destination, stripPngMetadata(await readFile(source)));
  else await copyFile(source, destination);
}

// Keep the original pixel data, palette, transparency, and color profile.
function stripPngMetadata(png) {
  const parts = [png.subarray(0, 8)];
  for (let offset = 8; offset + 12 <= png.length;) {
    const end = offset + 12 + png.readUInt32BE(offset);
    const type = png.toString('ascii', offset + 4, offset + 8);
    if (end > png.length) throw new Error('PNG inválido');
    if (!['tEXt', 'iTXt', 'zTXt', 'eXIf'].includes(type)) parts.push(png.subarray(offset, end));
    if (type === 'IEND') return Buffer.concat(parts);
    offset = end;
  }
  throw new Error('PNG incompleto');
}

const template = original
  .replace('<base href="/">', '<base href="' + base + '">\n  <meta name="ohana-site-base" content="' + base + '">')
  .replace(/(data-route="[^"]+" href=")\//g, '$1' + base)
  .replace('</head>', '  <style>.pages-demo-label{position:fixed;bottom:.65rem;left:.65rem;z-index:2;margin:0;padding:.2rem .5rem;background:#fffaf3;color:#514238;border:1px solid #d8cbbd;border-radius:4px;font:12px system-ui;pointer-events:none}</style>\n</head>')
  .replace('</body>', '  <p class="pages-demo-label">Versión de demostración</p>\n</body>');

function escapeHtml(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
}

for (const [path, [title, description]] of Object.entries(metadata)) {
  if (!/^\/(?:[\w-]+(?:\/[\w-]+)*)?$/.test(path)) throw new Error('Ruta inválida: ' + path);
  const folder = join(output, path.slice(1));
  await mkdir(folder, { recursive: true });
  const html = template
    .replace(/<title>[^<]*<\/title>/, () => '<title>' + escapeHtml(title) + '</title>')
    .replace(/<meta name="description" content="[^"]*">/, () => '<meta name="description" content="' + escapeHtml(description) + '">');
  await writeFile(join(folder, 'index.html'), html);
}
await writeFile(join(output, '404.html'), template);
await writeFile(join(output, '.nojekyll'), '');
console.log(output);
