import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const store = 'https://ohananatural.com';
const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const imageFormats = new Map([
  ['image/jpeg', ['jpg', bytes => bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))]],
  ['image/png', ['png', bytes => bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))]],
  ['image/webp', ['webp', bytes => bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP']],
]);
const maxImageBytes = 16_000_000;

// Google taxonomy IDs. Product overrides refine broad ERP categories.
const productCategories = new Map([
  ['jabon-cuerpo-tallow', 2503], ['desodorante', 543598],
  ['bug-balm', 5820], ['tonico-hamamelis', 543658], ['nourishing-lip-balm', 543573],
  ['tallow-piel-madura-y-seca', 2592], ['tallow-piel-sensible', 2592],
  ['body-butter', 2592], ['magnesium-lotion', 2592],
]);
const categoryGroups = new Map([
  ['jabones', 2503], ['desodorantes', 484], ['cuidado-capilar', 486],
  ['cuidado-facial-y-corporal', 567], ['cuidado-facial-corporal', 567], ['cuidado-corporal', 567],
]);

function cleanText(value) {
  return String(value ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/\s+/gu, ' ').trim();
}

function xml(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&apos;');
}

function limit(text, length) {
  return Array.from(text).slice(0, length).join('');
}

function tag(name, value) {
  return '      <g:' + name + '>' + xml(value) + '</g:' + name + '>';
}

async function productPhoto(product, { origin, company, apikey }) {
  for (const path of new Set([product.photo_path, ...(product.gallery_paths || [])])) {
    if (typeof path !== 'string' || !path.startsWith(company + '/')) continue;
    const parts = path.split('/');
    if (parts.some(part => !part || part === '.' || part === '..')) continue;
    const response = await fetch(origin + '/storage/v1/object/authenticated/catalog-images/' +
      parts.map(encodeURIComponent).join('/'), {
      headers: { apikey }, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(12000),
    });
    if ([400, 403, 404].includes(response.status)) continue;
    if (!response.ok) throw new Error('No se pudo consultar una fotografía comercial: ' + response.status);
    const contentType = response.headers.get('content-type')?.split(';')[0];
    if (!imageFormats.has(contentType) || Number(response.headers.get('content-length')) > maxImageBytes) continue;
    const bytes = Buffer.from(await response.arrayBuffer());
    if (!bytes.length || bytes.length > maxImageBytes) continue;
    // Some commercial files were uploaded with a MIME type that differs from their format.
    const format = [...imageFormats.values()].find(([, matches]) => matches(bytes));
    if (format) return { ext: format[0], bytes, path };
  }
  return null;
}

function variantSize(name) {
  // Only group variants when their actual sizes distinguish them.
  return name.match(/(\d+(?:[.,]\d+)?\s*(?:kg|g|ml|l|oz))$/iu)?.[1].toUpperCase().replace(',', '.').replace(/\s+/gu, ' ') || '';
}

function identifiers(variant) {
  const gtin = cleanText(variant.gtin);
  const check = [...gtin].slice(0, -1).reverse().reduce((sum, digit, index) =>
    sum + Number(digit) * (index % 2 === 0 ? 3 : 1), 0);
  const validGtin = /^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(gtin)
    && !/^0+$/.test(gtin) && (check + Number(gtin.at(-1))) % 10 === 0;
  const mpn = cleanText(variant.mpn);
  return [
    ...(validGtin ? [tag('gtin', gtin)] : []),
    ...(mpn && mpn.length <= 70 ? [tag('mpn', mpn)] : []),
    ...(!validGtin && !(mpn && mpn.length <= 70) ? [tag('identifier_exists', 'no')] : []),
  ];
}

export async function writeMerchantFeed(output, products, categories, storage) {
  const groups = new Map(categories.map(category => [category.id, category.slug]));
  const items = [];
  const photos = new Map();
  const usedIds = new Set();
  for (const product of products) {
    if (!uuid.test(product.id) || !slug.test(product.slug)) throw new Error('Ruta comercial inválida para Merchant Center.');
    const photo = await productPhoto(product, storage);
    if (!photo) {
      console.warn('Merchant Center: producto sin foto comercial apta: ' + product.slug);
      continue;
    }
    const directory = join(output, 'merchant-images');
    const filename = product.id + '.' + photo.ext;
    await mkdir(directory, { recursive: true });
    await writeFile(join(directory, filename), photo.bytes);
    photos.set(product.id, { path: photo.path, url: store + '/merchant-images/' + filename });
    const name = cleanText(product.name);
    const description = cleanText(product.summary) || cleanText(product.description);
    if (!name || !description) {
      console.warn('Merchant Center: producto sin texto comercial: ' + product.slug);
      continue;
    }
    const offers = product.variants.filter(variant => uuid.test(variant.id)
      && cleanText(variant.name) && Number.isFinite(variant.price) && variant.price > 0
      && ['Disponible', 'Agotado', 'Consultar disponibilidad'].includes(variant.availability));
    if (!offers.length) continue;

    const sizes = offers.map(variant => variantSize(cleanText(variant.name)));
    const groupBySize = offers.length > 1 && sizes.every(Boolean) && new Set(sizes).size === offers.length;
    const category = productCategories.get(product.slug) || categoryGroups.get(groups.get(product.category_id)) || 2915;
    const canonical = store + '/producto/' + product.slug + '/';
    for (const [index, variant] of offers.entries()) {
      if (usedIds.has(variant.id)) throw new Error('Variante duplicada para Merchant Center: ' + variant.id);
      usedIds.add(variant.id);
      const presentation = cleanText(variant.name);
      const title = presentation.toLowerCase().includes(name.toLowerCase())
        ? presentation
        : limit(name, Math.max(1, 147 - Array.from(presentation).length)) + ' · ' + presentation;
      items.push([
        '    <item>',
        tag('id', variant.id),
        tag('title', limit(title, 150)),
        tag('description', limit(description, 5000)),
        tag('link', canonical + '?variant=' + variant.id),
        tag('canonical_link', canonical),
        tag('image_link', store + '/merchant-images/' + filename),
        tag('price', variant.price.toFixed(2) + ' GTQ'),
        tag('availability', variant.availability === 'Disponible' ? 'in_stock' : 'out_of_stock'),
        tag('brand', 'OHANA'),
        tag('condition', 'new'),
        tag('google_product_category', category),
        ...(groupBySize ? [tag('item_group_id', product.id), tag('size', sizes[index])] : []),
        ...identifiers(variant),
        '    </item>',
      ].join('\n'));
    }
  }
  await writeFile(join(output, 'merchant-feed.xml'), [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
    '  <channel>',
    '    <title>OHANA</title>',
    '    <link>' + store + '/</link>',
    '    <description>Catálogo comercial publicado de OHANA</description>',
    ...items,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n'));
  return photos;
}
