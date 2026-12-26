import { origin, company, apikey } from './catalog-commercial-config.mjs';
function element(tag, value) {
  const node = document.createElement(tag);
  if (value !== undefined && value !== null) node.textContent = value;
  return node;
}

async function photo(path, label) {
  if (typeof path !== 'string' || !path.startsWith(company + '/')) return null;
  const parts = path.split('/');
  if (parts.some(part => !part || part === '.' || part === '..')) return null;
  try {
    const response = await fetch(origin + '/storage/v1/object/authenticated/catalog-images/' +
      parts.map(encodeURIComponent).join('/'), {
      headers: { apikey }, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) return null;
    const blob = await response.blob();
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(blob.type)) return null;
    const url = URL.createObjectURL(blob);
    const img = element('img');
    img.alt = label;
    img.src = url;
    try {
      await img.decode();
      return img;
    } catch {
      URL.revokeObjectURL(url);
      return null;
    }
  } catch {
    return null;
  }
}

async function loadCatalog() {
  const response = await fetch(origin + '/rest/v1/rpc/web_catalog_v1', {
    method: 'POST', cache: 'no-store', redirect: 'error',
    headers: { apikey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_company: company }),
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error('Catálogo no disponible');
  return response.json();
}

async function loadAttributes() {
  const asset = document.querySelector('meta[name=ohana-web-attributes]')?.content;
  if (!asset) return {};
  try {
    const response = await fetch(new URL(asset, document.baseURI), { signal: AbortSignal.timeout(4000) });
    return response.ok ? await response.json() : {};
  } catch {
    return {};
  }
}
const [data, attributes] = await Promise.all([
  loadCatalog().catch(() => ({ categories: [], products: [], failed: true })),
  loadAttributes(),
]);
const paths = new Set([
  ...data.categories.map(item => item.photo_path),
  ...data.products.flatMap(item => [item.photo_path, ...(item.gallery_paths || [])]),
].filter(Boolean));
const initialPhoto = document.querySelector('img[data-catalog-photo]');
const images = new Map(await Promise.all([...paths].map(async path => [path,
  path === initialPhoto?.dataset.catalogPhoto ? initialPhoto : await photo(path, ''),
])));
globalThis.ohanaDevelopmentCatalog = { ...data, attributes, images, production: true };
const { commercialAccount, commercialFlow } = await import('./cuenta-integrada.js?v=registro-real-1');
globalThis.ohanaCommercialAuth = commercialAccount;
globalThis.ohanaCommercialFlow = commercialFlow;
if (location.origin === 'https://ohananatural.com') {
  try {
    const { initAnalytics } = await import('./analytics.js?v=3');
    globalThis.ohanaInitAnalytics = initAnalytics;
  } catch { /* Analytics is optional for the store. */ }
}
await import('./product-account.js?v=atributos-web-1');
