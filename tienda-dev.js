const expected = 'https://andresrossil.github.io/ohana-web/tienda-dev/';
const url = new URL(location.href);
const fragment = new URLSearchParams(url.hash.slice(1));
const code = url.searchParams.get('code');
const recovery = url.searchParams.get('flow') === 'recovery';
const stale = ['error', 'error_code', 'error_description', 'access_token', 'refresh_token', 'provider_token', 'provider_refresh_token', 'token', 'token_hash'];
const hasError = stale.some(key => url.searchParams.has(key) || fragment.has(key));
if (code || hasError || recovery) history.replaceState(null, '', url.pathname);
const { loadDevelopmentCatalog, photo } = await import('./catalog-dev.js?v=tienda-dev-1');
const { createCommercialAuth } = await import('./commercial-auth.js');
const { createClient } = await import('./supabase-dev.js');
const commercial = createCommercialAuth({ createClient: createClient, key: 'sb_publishable_rY9TepT30MbwV6UqP4DLig_TVMkFijN' }, expected);
globalThis.ohanaCommercialAuth = commercial;
let returnMessage = hasError ? 'El enlace no es válido o ya venció. Solicita uno nuevo desde Mi cuenta.' : '';
if (code && !hasError) {
  try { await commercial.exchange(code); returnMessage = recovery ? '' : 'Tu correo quedó verificado.'; }
  catch { returnMessage = 'No se pudo validar el enlace. Solicita otro y ábrelo en el navegador donde lo pediste.'; }
}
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
await import('./product-dev.js?v=accounts-1');
if (returnMessage || recovery) window.dispatchEvent(new CustomEvent('ohana-auth-return', { detail: { message: returnMessage, recovery } }));
