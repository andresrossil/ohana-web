import { buildWebAttributes } from './build-web-attributes.mjs';
import { attributeModel, attributeRibbon } from '../web-attributes.mjs';
import { copyFile, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { origin, company, apikey } from '../catalog-commercial-config.mjs';
import { writeMerchantFeed } from './merchant-feed.mjs';

const project = new URL('../', import.meta.url);
const base = '/ohana-web/';
const siteBase = `<base href="${base}"><meta name="ohana-site-base" content="${base}"><script>
  if (['ohananatural.com', 'www.ohananatural.com'].includes(location.hostname)) {
    document.querySelector('base').setAttribute('href', '/');
    document.querySelector('meta[name=ohana-site-base]').content = '/';
  }
</script>`;
const original = await readFile(new URL('index.html', project), 'utf8');
const metadata = JSON.parse(original.match(/<script type="application\/json" id="route-metadata">([\s\S]*?)<\/script>/)[1]);
const assets = new Set([...original.matchAll(/\bsrc="([^"]+)"/g)].map(match => decodeURIComponent(match[1].split('?')[0])));
assets.add('style.css');
const allowed = /^(?:style\.css|product\.js|INICIO\.png|FONDO CATALOGO\.png|COMPLETO\.jpg|assets\/(?:[\w-]+\/)*[\w-]+\.(?:png|jpe?g|webp))$/i;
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

const officialSite = 'https://ohananatural.com/';
const brandName = 'OHANA Natural';
const faviconSizes = [32, 48, 96, 192];
const touchIconSize = 180;
const faviconLinks = faviconSizes.map(size =>
  '  <link rel="icon" type="image/png" sizes="' + size + 'x' + size + '" href="' + officialSite + 'favicon-' + size + '.png">'
).concat('  <link rel="apple-touch-icon" sizes="180x180" href="' + officialSite + 'favicon-180.png">').join('\n');
function withFavicons(html) {
  return html.replace('</head>', faviconLinks + '\n</head>');
}
for (const size of [...faviconSizes, touchIconSize]) {
  const filename = 'favicon-' + size + '.png';
  const png = await readFile(new URL(filename, project));
  if (png.readUInt32BE(16) !== size || png.readUInt32BE(20) !== size) {
    throw new Error('Dimensiones incorrectas: ' + filename);
  }
  await writeFile(join(output, filename), stripPngMetadata(png));
}
const organizationId = officialSite + '#organization';
const identity = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': organizationId,
      name: brandName,
      alternateName: 'OHANA',
      url: officialSite,
      logo: {
        '@type': 'ImageObject',
        url: officialSite + 'assets/ohana-logo-transparent.png',
        contentUrl: officialSite + 'assets/ohana-logo-transparent.png',
        width: 776,
        height: 192,
      },
      email: 'contacto@ohananatural.com',
      telephone: '+50254532326',
      contactPoint: {
        '@type': 'ContactPoint',
        contactType: 'customer service',
        email: 'contacto@ohananatural.com',
        telephone: '+50254532326',
        url: officialSite + 'contacto/',
        areaServed: 'GT',
        availableLanguage: 'es',
      },
      sameAs: ['https://www.instagram.com/ohana.guate/'],
    },
    {
      '@type': 'WebSite',
      '@id': officialSite + '#website',
      name: brandName,
      alternateName: 'OHANA',
      url: officialSite,
      publisher: { '@id': organizationId },
    },
  ],
};

const template = withFavicons(original)
   .replace('<base href="/">', siteBase)
  .replace(/(data-route="[^"]+" href=")\//g, '$1');

function escapeHtml(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
}

const storefrontStartup = `<style>
  #storefront-startup[hidden] { display: none; }
  html[data-storefront-startup] #contenido { display: none; }
  html[data-storefront-startup] #storefront-startup { display: block; padding-block: 2rem; color: var(--muted); }
</style><script>
  const storefrontBase = document.querySelector('meta[name=ohana-site-base]').content.replace(/\\/$/, '');
  const storefrontPath = location.pathname.slice(storefrontBase.length).replace(/\\/+$/, '');
  if (storefrontPath && !document.querySelector('meta[name=ohana-product-prerender]')) document.documentElement.setAttribute('data-storefront-startup', '');
</script>`;
const storefrontModule = `<script type="module">
  try {
    await import('./catalog-commercial.js?v=atributos-web-1');
    document.documentElement.removeAttribute('data-storefront-startup');
  } catch {
    const startup = document.querySelector('#storefront-startup');
    startup.textContent = 'No se pudo cargar la página. Recarga para reintentar.';
  }
</script>`;

// Production shares the storefront template with the test store, but never renders its example forms.
const commercialMetadata = {
  ...metadata,
  '/checkout': ['Finalizar pedido · OHANA', 'Revisa tu carrito y los datos de entrega.'],
  '/pedido-demo': ['Confirmación de pedido · OHANA', 'Consulta el resumen de tu pedido.'],
  '/mi-cuenta': ['Mi cuenta · OHANA', 'Consulta las opciones de acceso a tu cuenta.'],
  '/mi-cuenta/direcciones': ['Mis direcciones · OHANA', 'Consulta y administra tus direcciones de entrega.'],
  '/mi-cuenta/pedidos': ['Mis pedidos · OHANA', 'Consulta el historial y seguimiento de tus pedidos.'],
  '/mi-cuenta/datos-personales': ['Mis datos personales · OHANA', 'Administra tus datos personales en OHANA.'],
  '/mi-cuenta/seguridad': ['Seguridad · OHANA', 'Administra la seguridad de tu cuenta.'],
};

const publicRegistration = process.env.OHANA_PUBLIC_REGISTRATION !== 'false';
const accountTemplate = publicRegistration
  ? template
      .replace('<p class="account-note">En esta prueba, los datos se usan solo durante la interacción y se descartan al salir del formulario.</p>', '')
      .replace('<button type="button" class="order-primary" data-account-action="register">Crear cuenta</button>', `<button type="button" class="order-primary" data-account-action="register">Crear cuenta</button>
        <button type="button" class="order-link" id="auth-confirm-existing">Ya tengo un código de confirmación</button>`)
      .replace('>Crear una cuenta</button>', '>Crear cuenta</button>')
  : template
      .replace(/^[ \t]*<button [^\n]*data-auth-(?:open|next)="register"[^\n]*\n/gm, '')
      .replace(/<form [^>]*data-auth-view="register"[^>]*>[\s\S]*?<\/form>/, '');

const commercialStore = accountTemplate
  .replace('</head>', '<meta property="og:site_name" content="' + brandName + '">\n</head>')
  .replace('style.css?v=fase-2', 'style.css?v=atributos-web-1')
  .replace(/(<script type="application\/json" id="route-metadata">)[\s\S]*?(<\/script>)/,
    (_, start, end) => start + JSON.stringify(commercialMetadata) + end)
  .replace(/<details class="demo-access">[\s\S]*?<\/details>/, '')
  .replace(/<form [^>]*data-auth-view="whatsapp"[^>]*>[\s\S]*?<\/form>/, '')
  .replace('<p class="order-note">Demostración<span id="checkout-guest-note"> · Puedes comprar como invitado</span></p>',
    '<p class="order-note" id="checkout-guest-note">Puedes comprar como invitado</p>')
  .replace('Gracias por tu pedido de prueba', 'Gracias por tu pedido')
  .replace('Demostración. No se generó ningún pedido real.', '')
  .replace('Referencia ficticia', 'Referencia')
  .replace('Envío de demostración', 'Envío')
  .replace('<p class="account-note">Pedido de demostración.</p>', '')
  .replace('Código de prueba<input name="verificationCode"', 'Código de verificación<input name="verificationCode"')
  .replace('id="auth-secret-1" type="password" name="password" autocomplete="new-password"', 'id="auth-secret-1" type="password" name="password" autocomplete="current-password"')
  .replace('<p class="account-status" id="auth-status" role="status" aria-atomic="true"></p>', `<p class="account-status" id="auth-status" role="status" aria-atomic="true"></p>
      <nav class="auth-policies" aria-label="Políticas de OHANA">
        <a data-route="/terminos-y-condiciones" href="terminos-y-condiciones">Términos y condiciones</a>
        <a data-route="/politica-de-privacidad" href="politica-de-privacidad">Política de privacidad</a>
      </nav>`)
  .replace('</head>', storefrontStartup + '\n</head>')
  .replace('<main id="contenido">', '<p id="storefront-startup" class="shell" role="status" hidden>Cargando…</p>\n  <main id="contenido">')
  .replace(/(<section class="shell category-section"[^>]*)(>)/, '$1 hidden$2')
  .replace(/(<ul class="category-grid">)[\s\S]*?(<\/ul>)/, '$1$2')
  .replace(/^[ \t]*<button type="button" data-category-filter="(?!todos")[^\n]+\n/gm, '')
  .replace(/(<div class="products product-grid">)[\s\S]*?(\n      <\/div>)/, '$1$2')
  .replace(' aria-describedby="contact-demo"', '')
  .replace('        <p id="contact-demo">Formulario de demostración. No se envían mensajes reales.</p>\n', '')
  .replace('type="button" class="order-primary" id="contact-send"', 'type="submit" class="order-primary" id="contact-send"')
  .replace('<p class="contact-status"', '<div hidden><label>Sitio web<input name="website" tabindex="-1" autocomplete="off"></label></div><p class="contact-status"')
  .replace('name="fullName" required', 'name="fullName" autocomplete="name" maxlength="120" required')
  .replace('<label>Correo electrónico<input name="email" type="email" required', '<label>Correo electrónico<input name="email" type="email" autocomplete="email" maxlength="254" required')
  .replace('name="phone" type="tel" inputmode="tel"', 'name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="50"')
  .replace('name="subject" required', 'name="subject" maxlength="150" required')
  .replace('name="message" rows="4" required', 'name="message" rows="4" maxlength="3000" required')
  .replace('<div data-menu-guest>', '<div data-menu-guest><button type="button" id="account-open-home">Mi cuenta</button>')
  .replace('<p class="account-note">Código ficticio <strong>123456</strong>. No se enviará ningún mensaje.</p>', '<label>Correo electrónico<input name="email" type="email" autocomplete="email" required></label>')
  .replace('name="code" type="text" inputmode="numeric" maxlength="6" required', 'name="code" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,10}" maxlength="10" required')
  .replaceAll('Contraseña de prueba','Contraseña')
  .replaceAll('<p class="account-note">Demostración. Usa datos ficticios.</p>', '')
  .replace('Direcciones de demostración para esta sesión.','Direcciones de entrega.')
  .replace('Historial de demostración.','Historial de pedidos.')
  .replace('Iniciar sesión de prueba','Iniciar sesión')
  .replace('Simular recuperación','Enviar código')
  .replace('Simular cambio','Guardar nueva contraseña')
  .replace('El cambio de prueba no altera las credenciales de acceso.','Usa tu nueva contraseña la próxima vez que inicies sesión.')
  .replace(/<script src="product\.js[^"]*" defer><\/script>/, storefrontModule);
await copyFile(new URL('catalog-commercial.js', project), join(output, 'catalog-commercial.js'));

const indexablePages = new Map(['/','/productos','/nuestra-esencia','/contacto','/politica-de-privacidad','/terminos-y-condiciones','/envios-y-devoluciones']
  .map(path => [path, metadata[path]]));
const canonicalUrl = path => 'https://ohananatural.com' + (path === '/' ? path : path + '/');

function pageHtml(title, description, canonical, indexable = false) {
  const attributeTag = attributeSnapshot.asset ? '<meta name="ohana-web-attributes" content="' + attributeSnapshot.asset + '">' : '';
  const indexingTags = (indexable ? '' : '<meta name="robots" content="noindex">')
    + (canonical ? '<link rel="canonical" href="' + canonical + '">' : '') + attributeTag;
  return commercialStore
    .replace(/<title>[^<]*<\/title>/, () => '<title>' + escapeHtml(title) + '</title>')
    .replace(/<meta name="description" content="[^"]*">/, () => '<meta name="description" content="' + escapeHtml(description) + '">')
    .replace('<meta name="robots" content="noindex">', indexingTags);
}

async function writePage(path, html) {
  if (!/^\/(?:[\w-]+(?:\/[\w-]+)*)?$/.test(path)) throw new Error('Ruta inválida: ' + path);
  const folder = join(output, path.slice(1));
  await mkdir(folder, { recursive: true });
  await writeFile(join(folder, 'index.html'), html);
}

await copyFile(new URL('catalog-commercial-config.mjs', project), join(output, 'catalog-commercial-config.mjs'));
const [catalogResponse, attributeSnapshot] = await Promise.all([fetch(origin + '/rest/v1/rpc/web_catalog_v1', {
  method: 'POST', headers: { apikey, 'Content-Type': 'application/json' },
  body: JSON.stringify({ p_company: company }), signal: AbortSignal.timeout(15000), redirect: 'error',
}), buildWebAttributes(output, { origin, company, apikey })]);
if (!catalogResponse.ok) throw new Error('No fue posible generar las páginas del catálogo.');
const { products, categories } = await catalogResponse.json();
if (!Array.isArray(products) || !Array.isArray(categories)) throw new Error('El catálogo no devolvió productos y categorías.');
const webAttributes = attributeModel(attributeSnapshot.data, new Set(products.map(product => product.id)));
const productPhotos = await writeMerchantFeed(output, products, categories, { origin, company, apikey });
const productPages = new Map();
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function addPublicPage(path, details) {
  if (indexablePages.has(path)) throw new Error('Ruta comercial duplicada: ' + path);
  indexablePages.set(path, details);
}

for (const category of categories) {
  if (!slugPattern.test(category.slug || '')) throw new Error('Ruta de categoría inválida.');
  const path = '/productos/' + category.slug;
  addPublicPage(path, [
    category.name + ' · OHANA',
    category.description?.trim() || metadata[path]?.[1] || 'Explora ' + category.name + ' en OHANA.',
  ]);
}
for (const product of products) {
  if (!slugPattern.test(product.slug || '') || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(product.id || '')) {
    throw new Error('Ruta comercial inválida en el catálogo.');
  }
  const path = '/producto/' + product.slug;
  const title = product.seo_title || product.name + ' · OHANA';
  const summary = product.seo_description ?? product.summary ?? '';
  addPublicPage(path, [title, summary]);
  productPages.set(path, product);
  await writePage('/producto/' + product.id, pageHtml(title, summary, canonicalUrl(path)));
}
for (const [path, [title, description]] of Object.entries(commercialMetadata)) {
  if (!indexablePages.has(path) && !path.startsWith('/productos/')) {
    const shippingAlias = ['/envios-y-entregas', '/cambios-y-devoluciones'].includes(path);
    await writePage(path, pageHtml(title, description, shippingAlias ? canonicalUrl('/envios-y-devoluciones') : undefined));
  }
}

function productPageHtml(html, product, title, summary, url) {
  const photo = productPhotos.get(product.id);
  const name = escapeHtml(product.name);
  const alt = escapeHtml('Fotografía de ' + product.name);
  const meta = (property, value) => '<meta property="' + property + '" content="' + escapeHtml(value) + '">';
  const tags = [
    '<meta name="ohana-product-prerender" content="true">',
    meta('og:type', 'product'), meta('og:url', url), meta('og:title', title),
    meta('og:description', summary),
    ...(photo ? [meta('og:image', photo.url), meta('og:image:alt', 'Fotografía de ' + product.name)] : []),
  ];
  const availability = { Disponible: 'InStock', Agotado: 'OutOfStock' };
  const offers = product.variants.filter(variant => Number.isFinite(variant.price) && variant.price > 0
    && Object.hasOwn(availability, variant.availability)).map(variant => ({
    '@type': 'Offer', url: url + '?variant=' + encodeURIComponent(variant.id),
    price: variant.price, priceCurrency: 'GTQ',
    availability: 'https://schema.org/' + availability[variant.availability],
  }));
  const schema = {
    '@context': 'https://schema.org', '@type': 'Product', '@id': url + '#product',
    name: product.name, url, brand: { '@type': 'Brand', name: brandName },
    ...(product.description || product.summary ? { description: product.description || product.summary } : {}),
    ...(photo ? { image: photo.url } : {}),
    ...(offers.length ? { offers } : {}),
  };
  const json = JSON.stringify(schema).replaceAll('<', '\\u003c');
  tags.push('<script type="application/ld+json">' + json + '</script>');
  // Render the existing product classes with public catalog data before the storefront activates.
  const template = html.match(/<template id="product-template">([\s\S]*?)<\/template>/)[1];
  const fields = [product.description, product.ingredients, product.benefits, product.directions, product.storage, product.delivery];
  let field = 0;
  const detail = template.split('<section class="detail-related-section"')[0]
    .replace('<div class="detail-sections">', () => attributeRibbon(webAttributes.ribbon(product.id)) + '<div class="detail-sections">')
    .replace(/<form class="detail-form">[\s\S]*?<\/form>/, '')
    .replace('<h1 tabindex="-1"></h1>', () => '<h1 tabindex="-1">' + name + '</h1>')
    .replace('<p class="detail-summary"></p>', () => product.summary ? '<p class="detail-summary">' + escapeHtml(product.summary) + '</p>' : '')
    .replace(/(<details><summary>[^<]*<\/summary><p[^>]*>)[\s\S]*?(<\/p><\/details>)/g, (_, start, end) => {
      const value = fields[field++]?.trim();
      return value ? start + escapeHtml(value) + end : '';
    })
    .replace(/(<figure class="photo detail-photo">)[\s\S]*?(<\/figure>)/, (full, start, end) => photo
      ? start + '<img src="' + escapeHtml(photo.url) + '" alt="' + alt + '" data-catalog-photo="' + escapeHtml(photo.path) + '">' + end
      : full);
  return html
    .replace('</head>', () => tags.join('\n') + '\n</head>')
    .replace('<main id="contenido">', '<main id="contenido" hidden>')
    .replace('<main class="shell detail" id="product-detail" hidden></main>', () => '<main class="shell detail" id="product-detail">' + detail + '</main>');
}

for (const [path, [title, description]] of indexablePages) {
  const canonical = canonicalUrl(path);
  let html = pageHtml(title, description, canonical, true);
  if (productPages.has(path)) html = productPageHtml(html, productPages.get(path), title, description, canonical);
  const structuredData = '<script type="application/ld+json">' + JSON.stringify(identity) + '</script>';
  await writePage(path, path === '/' ? html.replace('</head>', structuredData + '\n</head>') : html);
}
const sitemap = Array.from(indexablePages.keys(), path => '<url><loc>' + canonicalUrl(path) + '</loc></url>');
await writeFile(join(output, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + sitemap.join('') + '</urlset>');
await writeFile(join(output, 'robots.txt'), 'User-agent: *\nSitemap: https://ohananatural.com/sitemap.xml\n');



const testStore = join(output, 'tienda-dev');
await mkdir(testStore, { recursive: true });
const developmentStore = template
  .replace('<head>', '<head>\n  <meta name="referrer" content="no-referrer">')
  .replace('</head>', '  <meta name="ohana-embedded-preview" content="true">\n</head>')
  .replace(/<script src="product\.js[^"]*" defer><\/script>/, '<script type="module" src="tienda-dev.js?v=fase-2"></script>')
  .replace('Todos los derechos reservados.</p>', 'Todos los derechos reservados. · <span class="pages-demo-label">Tienda de prueba · ohana-dev</span></p>');
await writeFile(join(testStore, 'index.html'), developmentStore);
await copyFile(new URL('tienda-dev.js', project), join(output, 'tienda-dev.js'));
for (const file of ['commercial-auth.js', 'supabase-dev.js', 'product-dev.js']) await copyFile(new URL(file, project), join(output, file));
const developmentCatalog = join(output, 'catalogo-dev');
await mkdir(developmentCatalog, { recursive: true });
await writeFile(join(developmentCatalog, 'index.html'), withFavicons(await readFile(new URL('catalog-dev.html', project), 'utf8')));
await copyFile(new URL('catalog-dev.js', project), join(output, 'catalog-dev.js'));
for (const file of ['cuenta-integrada.js', 'product-account.js', 'analytics.js', 'web-attributes.mjs', 'catalog-attribute-filters.mjs']) await copyFile(new URL(file, project), join(output, file));
await writeFile(join(output, 'analytics-tag.html'), withFavicons(await readFile(new URL('analytics-tag.html', project), 'utf8')));
await writeFile(join(output, '404.html'), commercialStore.replace('<head>', '<head><meta name="ohana-fallback" content="true">'));
await writeFile(join(output, '.nojekyll'), '');
console.log(output);
