const domain = 'https://ohananatural.com';
const storageKey = 'ohana-analytics-consent-v1';
let frame, ready = false, pending = [], lastPage = '';
let permission;

function saved(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function loadTag() {
  if (frame) return;
  frame = document.createElement('iframe');
  frame.hidden = true;
  frame.title = 'Medición de la tienda';
  frame.referrerPolicy = 'no-referrer';
  frame.src = '/analytics-tag.html';
  frame.addEventListener('load', () => {
    if (permission !== 'yes' || !frame?.contentWindow?.ohanaAnalyticsEvent) return;
    ready = true;
    for (const event of pending.splice(0)) deliver(event);
  }, { once: true });
  document.body.append(frame);
}

function deliver(event) {
  try { frame.contentWindow.ohanaAnalyticsEvent(...event); } catch { /* Analytics never gates shopping. */ }
}

function send(name, fields = {}) {
  if (permission !== 'yes') return;
  const event = [name, { ...fields, page_location: domain + (lastPage || '/'), page_referrer: '' }];
  if (ready) deliver(event);
  else if (pending.length < 100) pending.push(event);
}

export function initAnalytics(onAccept) {
  if (location.origin !== domain || /^\/(?:tienda-dev|catalogo-dev)(?:\/|$)/.test(location.pathname)) return;
  permission = saved(storageKey);
  const panel = document.createElement('aside');
  panel.className = 'ohana-analytics-consent';
  panel.setAttribute('aria-label', 'Preferencias de cookies');
  panel.innerHTML = '<p>¿Aceptas cookies analíticas para ayudarnos a mejorar la tienda?</p><div><button type="button" data-consent="yes" class="primary-button">Aceptar</button><button type="button" data-consent="no" class="secondary-button">Rechazar</button></div>';
  panel.hidden = permission === 'yes' || permission === 'no';
  const style = document.createElement('style');
  style.textContent = '.ohana-analytics-consent:not([hidden]){position:fixed;bottom:1rem;left:1rem;z-index:30;width:min(24rem,calc(100vw - 2rem));padding:1rem;background:#fffaf2;color:#34261d;border:1px solid #cbb9aa;border-radius:8px}.ohana-analytics-consent p{margin:0 0 .75rem}.ohana-analytics-consent div{display:flex;flex-wrap:wrap;gap:.5rem}.ohana-analytics-consent button{padding:.45rem .7rem;border:1px solid #8b503b;border-radius:6px;background:#fffaf2;color:#683822;cursor:pointer}.ohana-analytics-consent button[data-consent=yes]{background:#824834;color:#fffaf2}.ohana-analytics-settings{font:inherit;color:inherit;background:none;border:0;padding:0;text-decoration:underline;cursor:pointer}';
  document.head.append(style);
  document.body.append(panel);
  const settings = document.createElement('button');
  settings.type = 'button';
  settings.className = 'ohana-analytics-settings';
  settings.textContent = 'Cookies analíticas';
  settings.addEventListener('click', () => {
    panel.hidden = false;
    panel.querySelector('button').focus();
  });
  document.querySelector('.site-footer-legal')?.append(settings);
  panel.addEventListener('click', event => {
    const choice = event.target.closest('button[data-consent]')?.dataset.consent;
    if (!choice) return;
    const wasAllowed = permission === 'yes';
    permission = choice;
    try { localStorage.setItem(storageKey, choice); } catch { /* Preference still applies to this page. */ }
    panel.hidden = true;
    if (choice === 'yes') {
      loadTag();
      if (!wasAllowed) onAccept();
    } else {
      try { frame?.contentWindow?.ohanaDisableAnalytics?.(); } catch { /* The frame may still be loading. */ }
      frame?.remove();
      frame = undefined;
      ready = false;
      pending = [];
      lastPage = '';
      for (const cookie of document.cookie.split(';')) {
        const name = cookie.trim().split('=')[0];
        if (/^_ga(?:_[A-Z0-9]+)?$/i.test(name)) {
          document.cookie = name + '=; Max-Age=0; path=/';
          document.cookie = name + '=; Max-Age=0; path=/; domain=ohananatural.com';
        }
      }
    }
  });
  if (permission === 'yes') loadTag();
  return {
    send,
    page(path) {
      if (permission !== 'yes' || path === lastPage) return false;
      lastPage = path;
      send('page_view');
      return true;
    },
    async purchase(receiptKey, fields) {
      if (permission !== 'yes') return;
      try {
        // The checkout reference grants guest access and must never leave OHANA.
        const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('ohana-ga4-order-v1:' + receiptKey));
        if (permission !== 'yes') return;
        const id = Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2, '0')).join('');
        const key = 'ohana-ga4-purchase:' + id;
        if (saved(key)) return;
        try { localStorage.setItem(key, '1'); } catch { /* GA4 also deduplicates transaction_id. */ }
        send('purchase', { ...fields, transaction_id: id });
      } catch { /* Analytics never gates shopping. */ }
    },
  };
}
