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
export const commercialAccount = {
  observe: callback => db.auth.onAuthStateChange(callback),
  login: (email, password) => check(db.auth.signInWithPassword({ email, password })),
  signup: (email, password, fullName, phone) => check(db.auth.signUp({
    email, password, options: { emailRedirectTo: home + '?flow=confirm', data: { full_name: fullName, whatsapp: phone } },
  })),
  recover: email => check(db.auth.resetPasswordForEmail(email, { redirectTo: home + '?flow=recovery' })),
  async verify(email, token, recovery) {
    const result = await check(db.auth.verifyOtp({ email, token, type: recovery ? 'recovery' : 'email' }));
    const { user } = await check(db.auth.getUser());
    if (!result.session || !user || user.id !== result.user?.id) throw Error('missing_session');
  },
  logout: () => check(db.auth.signOut({ scope: 'local' })),
  password: password => check(db.auth.updateUser({ password })),
  saveProfile: (full_name, whatsapp) => check(db.auth.updateUser({ data: { full_name, whatsapp } })),
  async customer() {
    const { session } = await check(db.auth.getSession());
    if (!session) return null;
    const { user } = await check(db.auth.getUser());
    if (!user?.email_confirmed_at) return null;
    const metadata = user.user_metadata || {};
    const name = typeof metadata.full_name === 'string' ? metadata.full_name.trim().slice(0, 120) : '';
    const phone = typeof metadata.whatsapp === 'string' ? metadata.whatsapp.slice(0, 20) : '';
    return { linked: false, profile: { fullName: name || 'Cliente OHANA', email: user.email, phone }, orders: [], addresses: [], verification: { email: true, phone: false } };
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
