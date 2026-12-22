const domain = 'https://ohananatural.com';
const storageKey = 'ohana-analytics-consent-v1';
let frame, ready = false, pending = [], pageContext = null;
const entry = { referrer: '', campaign: {} };
let permission;

function saved(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

const trafficSources = {
  google: 'https://www.google.com/', instagram: 'https://www.instagram.com/',
  facebook: 'https://www.facebook.com/', bing: 'https://www.bing.com/',
  youtube: 'https://www.youtube.com/', tiktok: 'https://www.tiktok.com/',
  pinterest: 'https://www.pinterest.com/', whatsapp: 'https://www.whatsapp.com/',
  duckduckgo: 'https://duckduckgo.com/', x: 'https://x.com/',
};
const campaignMedia = new Set(['organic', 'social', 'organic_social', 'paid_social', 'cpc', 'email', 'referral']);

function attribution() {
  const query = new URLSearchParams(location.search);
  const source = query.get('utm_source')?.toLowerCase() || '';
  const medium = query.get('utm_medium')?.toLowerCase() || '';
  const aliases = { ig: 'instagram', fb: 'facebook', twitter: 'x' };
  const campaign = Object.hasOwn(aliases, source) ? aliases[source] : source;
  if ((Object.hasOwn(trafficSources, campaign) || campaign === 'newsletter') && campaignMedia.has(medium)) {
    return { campaign_source: campaign, campaign_medium: medium, page_referrer: trafficSources[campaign] || '' };
  }
  try {
    const from = new URL(document.referrer);
    if (!['http:', 'https:'].includes(from.protocol) || ['ohananatural.com', 'www.ohananatural.com'].includes(from.hostname)) return {};
    const host = from.hostname.toLowerCase();
    const network = Object.keys(trafficSources).find(name => {
      const base = new URL(trafficSources[name]).hostname.replace(/^www\./, '');
      return host === base || host.endsWith('.' + base);
    });
    if (network) return { page_referrer: trafficSources[network] };
    if (/^(?:www\.)?google\.(?:[a-z]{2}|(?:com|co)\.[a-z]{2})$/.test(host)) return { page_referrer: trafficSources.google };
    if (host === 'wa.me') return { page_referrer: trafficSources.whatsapp };
    if (host === 'youtu.be') return { page_referrer: trafficSources.youtube };
    if (host === 't.co' || host === 'twitter.com') return { page_referrer: trafficSources.x };
    return { campaign_source: 'other_referral', campaign_medium: 'referral' };
  } catch {
    return {};
  }
}

function loadTag() {
  if (frame) return;
  frame = document.createElement('iframe');
  frame.hidden = true;
  frame.title = 'Medición de la tienda';
  frame.referrerPolicy = 'no-referrer';
  frame.src = '/analytics-tag.html?v=3';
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
  const event = [name, {
    ...fields,
    page_location: pageContext?.location || domain + '/',
    page_title: pageContext?.title || 'OHANA',
    page_referrer: pageContext?.referrer || '',
  }, entry.campaign || {}];
  if (ready) deliver(event);
  else if (pending.length < 100) pending.push(event);
}

export function initAnalytics(onAccept) {
  if (location.origin !== domain || /^\/(?:tienda-dev|catalogo-dev)(?:\/|$)/.test(location.pathname)) return;
  const arrival = attribution();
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
      pageContext = null;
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
    page(path, title) {
      if (permission !== 'yes') return false;
      const location = domain + path;
      if (pageContext?.location === location) return false;
      const previous = pageContext?.location;
      if (!previous) {
        const { page_referrer: referrer = '', ...campaign } = arrival;
        entry.campaign = campaign;
        entry.referrer = referrer;
      }
      pageContext = { location, title, referrer: previous || entry.referrer };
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
