const origin = 'https://riepnkodiluscdfydqnv.supabase.co';
const company = 'ac091932-03b7-453b-b136-c9f95e1ef033';
// A publishable key identifies the development application. Storage RLS authorizes each request.
const apikey = 'sb_publishable_rY9TepT30MbwV6UqP4DLig_TVMkFijN';
const currency = new Intl.NumberFormat('es-GT', { style: 'currency', currency: 'GTQ' });
const status = document.querySelector('#catalog-status');
const results = document.querySelector('#catalog-results');

function element(tag, value) {
  const node = document.createElement(tag);
  if (value !== undefined && value !== null) node.textContent = value;
  return node;
}

export async function photo(path, label) {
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

async function productCard(product) {
  const article = element('article');
  const figure = element('figure');
  figure.className = 'photo';
  const image = await photo(product.photo_path, product.name);
  figure.append(image || element('figcaption', 'Fotografía no disponible'));
  const info = element('div');
  info.className = 'product-info';
  info.append(element('h3', product.name), element('p', product.summary));
  const variants = element('ul');
  for (const variant of product.variants) {
    variants.append(element('li', [variant.name, currency.format(variant.price), variant.availability].join(' · ')));
  }
  info.append(variants);
  article.append(figure, info);
  return article;
}

export async function loadDevelopmentCatalog() {
  const response = await fetch(origin + '/rest/v1/rpc/web_catalog_v1', {
    method: 'POST', cache: 'no-store', redirect: 'error',
    headers: { apikey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_company: company }),
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error('Catálogo no disponible');
  return response.json();
}

if (status && results) {
try {
  const { categories, products } = await loadDevelopmentCatalog();
  for (const category of categories) {
    const section = element('section');
    section.append(element('h2', category.name));
    const image = await photo(category.photo_path, category.name);
    if (image) section.append(image);
    const grid = element('div');
    grid.className = 'products product-grid';
    const items = products.filter(product => product.category_id === category.id);
    grid.append(...await Promise.all(items.map(productCard)));
    section.append(grid);
    results.append(section);
  }
  status.textContent = products.length ? '' : 'No hay productos publicados en desarrollo.';
} catch {
  status.textContent = 'No se pudo cargar el catálogo de desarrollo.';
} finally {
  results.setAttribute('aria-busy', 'false');
}

}
