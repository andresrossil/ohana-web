const expected = location.hostname === 'ohananatural.com' || location.hostname === 'www.ohananatural.com'
  ? 'https://ohananatural.com/tienda-dev/'
  : 'https://andresrossil.github.io/ohana-web/tienda-dev/';
const url = new URL(location.href);
const fragment = new URLSearchParams(url.hash.slice(1));
const code = url.searchParams.get('code');
const showRecoveryCode = url.searchParams.get('flow') === 'recovery' && !code && !url.hash;
const error = url.searchParams.get('error_code') || fragment.get('error_code')
  || url.searchParams.get('error') || fragment.get('error');
const authParameters = ['code', 'flow', 'error', 'error_code', 'error_description', 'access_token',
  'refresh_token', 'provider_token', 'provider_refresh_token', 'token', 'token_hash'];
const isAuthReturn = authParameters.some(key => url.searchParams.has(key) || fragment.has(key));
let recovery = false;
let returnMessage = '';
try {
  const { createCommercialAuth } = await import('./commercial-auth.js?v=recovery-code-1');
  const { createClient } = await import('./supabase-dev.js');
  const commercial = createCommercialAuth({ createClient, key: 'sb_publishable_rY9TepT30MbwV6UqP4DLig_TVMkFijN' }, expected);
  globalThis.ohanaCommercialAuth = commercial;

  if (error) {
    returnMessage = error === 'otp_expired'
      ? 'El enlace ya venció o ya fue utilizado. Solicita uno nuevo desde Mi cuenta.'
      : 'Supabase rechazó el enlace. Solicita uno nuevo desde Mi cuenta.';
  } else if (code) {
    try {
      const result = await commercial.exchange(code);
      const { session } = await commercial.session();
      if (!result.session || session?.user?.id !== result.user?.id) throw new Error('missing_session');
      recovery = result.redirectType === 'recovery';
      returnMessage = recovery ? '' : 'Tu sesión se inició correctamente.';
    } catch (error) {
      returnMessage = ['pkce_verifier_not_found', 'bad_code_verifier'].includes(error.code)
        ? 'Abre el enlace nuevo en el mismo navegador donde solicitaste la recuperación.'
        : 'No se pudo validar el enlace. Solicita otro desde Mi cuenta.';
    }
  } else if (isAuthReturn && !showRecoveryCode) {
    returnMessage = 'El enlace no trae un código de sesión válido. Solicita uno nuevo desde Mi cuenta.';
  }
} finally {
  if (isAuthReturn) history.replaceState(null, '', url.pathname);
}
const { loadDevelopmentCatalog, photo } = await import('./catalog-dev.js?v=tienda-dev-1');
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
await import('./product-dev.js?v=recovery-code-1');
if (returnMessage || recovery) window.dispatchEvent(new CustomEvent('ohana-auth-return', { detail: { message: returnMessage, recovery } }));

if (showRecoveryCode && !returnMessage) {
  const dialog = document.createElement('dialog');
  dialog.className = 'auth-dialog';
  dialog.setAttribute('aria-labelledby', 'recovery-code-title');
  dialog.innerHTML = `<form class="auth-form">
    <h2 id="recovery-code-title">Verifica tu recuperación</h2>
    <p>Escribe el correo y el código que recibiste de OHANA.</p>
    <label>Correo electrónico <input name="email" type="email" autocomplete="email" required></label>
    <label>Código de recuperación <input name="token" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,10}" required></label>
    <button type="submit" class="hero-link">Verificar código</button>
    <button type="button" class="order-secondary">Cancelar</button>
    <p role="status"></p>
  </form>`;
  document.body.append(dialog);
  const form = dialog.querySelector('form');
  const button = form.querySelector('[type=submit]');
  const status = form.querySelector('[role=status]');
  form.querySelector('[type=button]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    button.disabled = true;
    status.textContent = 'Verificando…';
    try {
      const commercial = globalThis.ohanaCommercialAuth;
      const result = await commercial.verifyRecovery(form.elements.email.value.trim(), form.elements.token.value.trim());
      const { session } = await commercial.session();
      if (!result.session || session?.user?.id !== result.user?.id) throw new Error('missing_session');
      dialog.close();
      window.dispatchEvent(new CustomEvent('ohana-auth-return', { detail: { message: '', recovery: true } }));
    } catch {
      status.textContent = 'El código no es válido o ya venció. Solicita uno nuevo desde Mi cuenta.';
      form.elements.token.value = '';
      form.elements.token.focus();
    } finally {
      button.disabled = false;
    }
  });
  dialog.showModal();
}
