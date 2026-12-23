import { createClient } from './supabase-dev.js';
const home = 'https://ohananatural.com/mi-cuenta/';
const db = createClient('https://fkkmhdwgldddoylnxnnh.supabase.co', 'sb_publishable_GCvZK0RfcbRs4UEKQQOM0w_cn_UCGkh', {
  auth: { flowType: 'pkce', detectSessionInUrl: false, storageKey: 'ohana-web-prod-auth' },
});
async function check(request) {
  const { data, error } = await request;
  if (error) throw error;
  return data;
}
async function orderDocumentRequest(body) {
  const { session } = await check(db.auth.getSession());
  const response = await fetch('https://fkkmhdwgldddoylnxnnh.supabase.co/functions/v1/web-order-document', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(session?.access_token ? { Authorization: 'Bearer ' + session.access_token } : {}) },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw Object.assign(new Error(error.message || 'No se pudo completar la solicitud.'), { code: error.code, details: error.details, status: response.status });
  }
  return response;
}

const company = 'a660e7dc-bdc5-4f7c-a9bb-02946ef3fe70';
function rpc(name, params = {}) {
  return check(db.rpc(name, { ...params, p_company: company }));
}
async function profile() {
  return rpc('web_my_profile');
}
export const commercialAccount = {
  observe: callback => db.auth.onAuthStateChange(callback),
  login: (email, password) => check(db.auth.signInWithPassword({ email, password })),
  async signup(email, password, fullName, phone) {
    const result = await check(db.auth.signUp({
      email, password, options: { emailRedirectTo: home + '?flow=confirm', data: { full_name: fullName, whatsapp: phone } },
    }));
    if (result.session) {
      await check(db.auth.signOut({ scope: 'local' }));
      throw Error('email_confirmation_required');
    }
  },
  recover: email => check(db.auth.resetPasswordForEmail(email, { redirectTo: home + '?flow=recovery' })),
  async verify(email, token, recovery) {
    const result = await check(db.auth.verifyOtp({ email, token, type: recovery ? 'recovery' : 'email' }));
    const { user } = await check(db.auth.getUser());
    if (!result.session || !user || user.id !== result.user?.id) throw Error('missing_session');
  },
  logout: () => check(db.auth.signOut({ scope: 'local' })),
  password: password => check(db.auth.updateUser({ password })),
  async saveProfile(full_name, whatsapp) {
    if (await profile()) return rpc('web_update_my_profile', { p_name: full_name, p_whatsapp: whatsapp });
    return check(db.auth.updateUser({ data: { full_name, whatsapp } }));
  },
  orders: async () => (await rpc('web_my_orders_v1')).map(order => ({ ...order, purchased: new Date(order.purchased) })),
  checkoutEnabled: () => rpc('web_checkout_enabled'),
  async recoverCheckoutContact(email, phone) {
    const publicGatewayKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZra21oZHdnbGRkZG95bG54bm5oIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTMzMDUxOTMsImV4cCI6MjEwODg4MTE5M30.0B7-XHE9dTksh177tWU4ZOD8tzgHOktTcAj7jpqCVZA";
    const response = await fetch('https://fkkmhdwgldddoylnxnnh.supabase.co/functions/v1/web-checkout-recover', {
      method: 'POST',
      headers: { apikey: publicGatewayKey, Authorization: 'Bearer ' + publicGatewayKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, phone }),
    });
    if (!response.ok) throw Error('checkout_recovery_unavailable');
  },
  async confirmOrder(key, data) {
    try {
      return await (await orderDocumentRequest({ action: 'confirm', receipt: key, order: data })).json();
    } catch (error) {
      if (error instanceof TypeError || error.status >= 500) {
        return rpc('web_confirm_order_v1', { p_key: key, p_data: data });
      }
      throw error;
    }
  },
  async downloadOrder(number, receipt) {
    const response = await orderDocumentRequest({ action: 'pdf', number, receipt });
    if (response.headers.get('Content-Type')?.split(';')[0] !== 'application/pdf') throw Error('Documento inválido.');
    const objectUrl = URL.createObjectURL(await response.blob());
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = 'OHANA-' + number + '.pdf';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
  },
  quote: (items, department) => rpc('web_cart_quote_v1', { p_items: items, p_department: department }),
  saveAddress: address => rpc('web_save_my_address', {
    p_id: address.id || null, p_label: address.label, p_address: address.address,
    p_department: address.department, p_municipality: address.municipality,
    p_zone: address.zone, p_instructions: address.instructions, p_primary: Boolean(address.preferred),
  }),
  removeAddress: id => rpc('web_delete_my_address', { p_id: id }),
  async customer() {
    const { session } = await check(db.auth.getSession());
    if (!session) return null;
    const { user } = await check(db.auth.getUser());
    if (!user?.email_confirmed_at) return null;
    let linkedProfile = await profile();
    const enrollment = linkedProfile ? 'linked' : await rpc('web_enroll_customer');
    if (enrollment === 'linked' && !linkedProfile) linkedProfile = await profile();
    if (linkedProfile) {
      const [addresses, history] = await Promise.all([rpc('web_my_delivery_addresses'), rpc('web_my_orders_v1')]);
      return {
        linked: true, verification: { email: true, phone: false },
        orders: history.map(order => ({ ...order, purchased: new Date(order.purchased) })),
        profile: { fullName: linkedProfile.name, email: user.email, phone: (linkedProfile.whatsapp || '').replace(/^\+502/, '') },
        addresses: addresses.map(address => ({
          id: address.id, label: address.label, address: address.address, department: address.department || '',
          municipality: address.municipality || '', zone: address.zone || '',
          instructions: address.instructions || '', preferred: address.is_primary,
        })),
      };
    }
    const metadata = user.user_metadata || {};
    const name = typeof metadata.full_name === 'string' ? metadata.full_name.trim().slice(0, 120) : '';
    const phone = typeof metadata.whatsapp === 'string' ? metadata.whatsapp.slice(0, 20) : '';
    return { linked: false, enrollment, profile: { fullName: name || 'Cliente OHANA', email: user.email, phone }, orders: [], addresses: [], verification: { email: true, phone: false } };
  },
};
const url = new URL(location.href);
const flow = url.searchParams.get('flow');
export const commercialFlow = url.pathname.replace(/\/$/, '') === '/mi-cuenta' && ['confirm', 'recovery'].includes(flow) ? flow : null;
if (commercialFlow || url.searchParams.has('code') || new URLSearchParams(url.hash.slice(1)).has('access_token')) {
  for (const name of ['flow','code','error','error_code','error_description']) url.searchParams.delete(name);
  url.hash = '';
  history.replaceState(null, '', url.pathname + url.search);
}
