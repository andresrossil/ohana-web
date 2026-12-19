import { loadDevelopmentCatalog, photo } from './catalog-dev.js?v=tienda-dev-1';
let data;
try {
  data = await loadDevelopmentCatalog();
} catch {
  data = { categories: [], products: [], failed: true };
}
const paths = new Set([
  ...data.categories.map(item => item.photo_path),
  ...data.products.flatMap(item => [item.photo_path, ...(item.gallery_paths || [])]),
].filter(Boolean));
const images = new Map(await Promise.all([...paths].map(async path => [path, await photo(path, '')])));
globalThis.ohanaDevelopmentCatalog = { ...data, images };
await import('./product.js?v=tienda-dev-1');
