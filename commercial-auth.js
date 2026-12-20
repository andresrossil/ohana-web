export function createCommercialAuth(sdk, redirect) {
  const db = sdk.createClient('https://riepnkodiluscdfydqnv.supabase.co', sdk.key, {
    auth: { flowType: 'pkce', storageKey: 'ohana-web-dev-auth', detectSessionInUrl: false },
  });
  const company = 'ac091932-03b7-453b-b136-c9f95e1ef033';
  async function check(request) {
    const { data, error } = await request;
    if (error) throw error;
    return data;
  }
  const rpc = (name, params = {}) => check(db.rpc(name, { ...params, p_company: company }));
  return {
    observe: callback => db.auth.onAuthStateChange(callback),
    session: () => check(db.auth.getSession()),
    login: (email, password) => check(db.auth.signInWithPassword({ email, password })),
    signup: (email, password, fullName, phone) => check(db.auth.signUp({
      email, password, options: { emailRedirectTo: redirect, data: { full_name: fullName, whatsapp: phone } },
    })),
    recover: email => check(db.auth.resetPasswordForEmail(email, { redirectTo: redirect + '?flow=recovery' })),
    verifyRecovery: (email, token) => check(db.auth.verifyOtp({ email, token, type: 'recovery' })),
    exchange: code => check(db.auth.exchangeCodeForSession(code)),
    logout: () => check(db.auth.signOut({ scope: 'local' })),
    password: password => check(db.auth.updateUser({ password })),
    async customer() {
      const { user } = await check(db.auth.getUser());
      if (!user?.email_confirmed_at) return null;
      const profile = await rpc('web_my_profile');
      const addresses = profile ? await rpc('web_my_delivery_addresses') : [];
      return {
        linked: Boolean(profile),
        profile: { fullName: profile?.name || '', email: user.email, phone: (profile?.whatsapp || '').replace(/^\+502/, '') },
        addresses: addresses.map(a => ({ id: a.id, label: a.label, address: a.address,
          department: a.department || '', municipality: a.municipality || '', zone: a.zone || '',
          instructions: a.instructions || '', preferred: a.is_primary })),
        orders: [],
        verification: { email: true, phone: false },
      };
    },
    saveProfile: (name, phone) => rpc('web_update_my_profile', { p_name: name, p_whatsapp: phone }),
    saveAddress: a => rpc('web_save_my_address', { p_id: a.id || null, p_label: a.label, p_address: a.address,
      p_department: a.department, p_municipality: a.municipality, p_zone: a.zone,
      p_instructions: a.instructions, p_primary: Boolean(a.preferred) }),
    removeAddress: id => rpc('web_delete_my_address', { p_id: id }),
  };
}
