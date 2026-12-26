import { createHash } from 'node:crypto';
import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const empty = { groups: [], attributes: [], products: [] };
const iconSource = 'https://cdn.jsdelivr.net/npm/lucide-static@1.65.0/icons/';
const digest = data => createHash('sha256').update(data).digest('hex').slice(0, 20);

// Publish only assigned attributes and the exact icon assets referenced by them.
export async function buildWebAttributes(output, { origin, company, apikey }) {
  const response = await fetch(origin + '/rest/v1/rpc/web_catalog_attributes_v1', {
    method: 'POST', headers: { apikey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_company: company }), redirect: 'error', signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error('No se pudieron consultar los atributos comerciales: ' + response.status);
  const raw = await response.json();
  if (!['groups', 'products', 'attributes'].every(key => Array.isArray(raw[key]))) throw new Error('Respuesta de atributos no compatible.');
  if (!raw.attributes.length) return { data: empty, asset: '' };
  const dir = join(output, 'attribute-icons');
  await mkdir(dir, { recursive: true });
  const icons = new Map();
  async function publishIcon(icon) {
    if (typeof icon !== 'string') return '';
    const png = icon.length <= 100000 && /^data:image\/png;base64,(iVBORw0KGgo[A-Za-z0-9+/]*={0,2})$/.exec(icon);
    if (png) {
      const bytes = Buffer.from(png[1], 'base64');
      const name = digest(bytes) + '.png';
      await writeFile(join(dir, name), bytes);
      return 'attribute-icons/' + name;
    }
    if (!/^[a-z0-9-]{1,70}$/.test(icon)) return '';
    const file = await fetch(iconSource + icon + '.svg', { redirect: 'error', signal: AbortSignal.timeout(10000) });
    if (file.status === 404) return '';
    if (!file.ok) throw new Error('No se pudo generar el icono ' + icon);
    const svg = (await file.text()).replace(/<!--[\s\S]*?-->/g, '');
    const allowedMarkup = /^(?:\s*<\/?(?:svg|g|path|circle|ellipse|rect|line|polyline|polygon)(?:\s+[a-zA-Z-]+="[a-zA-Z0-9 ./,:;#%+_-]*")*\s*\/?>)+\s*$/;
    if (svg.length > 12000 || !allowedMarkup.test(svg) || /\b(?:on[a-z]+|href|style)=/i.test(svg)) {
      throw new Error('Icono no valido: ' + icon);
    }
    const name = icon + '-lucide.svg';
    // SVGs are used exclusively as external img resources.
    await writeFile(join(dir, name), svg.replace('stroke="currentColor"', 'stroke="#8e4635"').replace('stroke-width="2"', 'stroke-width="1.65"'));
    return 'attribute-icons/' + name;
  }
  const attributes = await Promise.all(raw.attributes.map(async attribute => {
    const { id, group_id, name, display_order, icon, show_on_product, use_as_filter } = attribute;
    if (!icons.has(icon)) icons.set(icon, publishIcon(icon));
    return { id, group_id, name, display_order, icon: await icons.get(icon), show_on_product, use_as_filter };
  }));
  if (attributes.some(attribute => attribute.icon.endsWith('.svg'))) {
    await copyFile(new URL('./lucide-static.LICENSE', import.meta.url), join(dir, 'LICENSE.txt'));
  }
  const data = {
    groups: raw.groups.map(({ id, name, display_order }) => ({ id, name, display_order })),
    products: raw.products.map(({ product_id, attribute_ids }) => ({ product_id, attribute_ids })),
    attributes,
  };
  const json = JSON.stringify(data);
  const asset = 'web-attributes-' + digest(json) + '.json';
  await writeFile(join(output, asset), json);
  return { data, asset };
}
