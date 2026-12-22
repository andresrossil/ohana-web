const allowedOrigins = new Set(['https://ohananatural.com', 'https://www.ohananatural.com']);
const mailbox = 'contacto@ohananatural.com';
const encoder = new TextEncoder();
const limits = { fullName: 120, email: 254, phone: 50, subject: 150, message: 3000 } as const;
const emailPattern = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
const maxBodyBytes = 24576;

async function readBody(request: Request) {
  if (!request.body) throw new Error('Missing body');
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0;
  let body = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return JSON.parse(body + decoder.decode());
      size += value.byteLength;
      if (size > maxBodyBytes) {
        await reader.cancel();
        throw new Error('Body too large');
      }
      body += decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
}

Deno.serve(async request => {
  const origin = request.headers.get('origin') || '';
  const headers = new Headers({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin' });
  const respond = (status: number) => new Response(JSON.stringify({ ok: status === 200 }), { status, headers });

  if (!allowedOrigins.has(origin)) return respond(403);
  headers.set('Access-Control-Allow-Origin', origin);
  headers.set('Access-Control-Allow-Headers', 'content-type');
  headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method !== 'POST') return respond(405);
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') || '')) return respond(415);

  let data;
  try { data = await readBody(request); } catch { return respond(400); }
  if (!data || typeof data !== 'object' || Array.isArray(data) || data.website !== '') return respond(400);

  const fields = {} as Record<keyof typeof limits, string>;
  for (const key of Object.keys(limits) as (keyof typeof limits)[]) {
    if (typeof data[key] !== 'string') return respond(400);
    const value = data[key].trim();
    if ((!value && key !== 'phone') || value.length > limits[key] || value.includes('\0')
      || (key !== 'message' && /[\r\n]/.test(value))) return respond(400);
    fields[key] = value;
  }
  if (!emailPattern.test(fields.email)) return respond(400);

  const brevoKey = Deno.env.get('BREVO_API_KEY');
  const project = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!brevoKey || !project || !serviceKey) return respond(503);

  try {
    const key = await crypto.subtle.importKey('raw', encoder.encode(serviceKey), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    async function fingerprint(value: string) {
      const digest = await crypto.subtle.sign('HMAC', key, encoder.encode(value));
      return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
    }
    const email = fields.email.toLowerCase();
    const claim = await fetch(project + '/rest/v1/rpc/web_contact_claim', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(5000),
      headers: { apikey: serviceKey, Authorization: 'Bearer ' + serviceKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        p_sender: await fingerprint('sender:' + email),
        p_message: await fingerprint('message:' + JSON.stringify([email, fields.subject, fields.message])),
      }),
    });
    if (!claim.ok) return respond(503);
    if (await claim.json() !== true) return respond(429);

    const result = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000),
      headers: { 'api-key': brevoKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sender: { email: mailbox, name: 'OHANA' },
        to: [{ email: mailbox }],
        replyTo: { email: fields.email },
        subject: 'Consulta web · ' + fields.subject,
        textContent: ['Nombre: ' + fields.fullName, 'Correo: ' + fields.email,
          'Teléfono: ' + (fields.phone || 'No indicado'), '', fields.message].join('\n'),
      }),
    });
    if (!result.ok) {
      console.error('Brevo contact delivery failed', result.status);
      return respond(502);
    }
    return respond(typeof (await result.json()).messageId === 'string' ? 200 : 502);
  } catch {
    return respond(503);
  }
});
