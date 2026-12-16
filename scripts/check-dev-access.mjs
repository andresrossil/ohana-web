import assert from 'node:assert/strict';

const origin = 'https://riepnkodiluscdfydqnv.supabase.co';
const key = process.env.OHANA_DEV_KEY;

async function request(path, { token, body } = {}) {
  const headers = { apikey: key };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';
  return fetch(origin + path, {
    method: body ? 'POST' : 'GET',
    headers,
    body: body ? JSON.stringify(body) : undefined,
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  });
}

async function login(account) {
  const response = await request('/auth/v1/token?grant_type=password', {
    body: { email: account.email, password: account.password },
  });
  assert(response.ok);
  const session = await response.json();
  assert.equal(session.user.id, account.id);
  assert(session.access_token);
  return session.access_token;
}

async function rpc(name, company, token) {
  return request('/rest/v1/rpc/' + name, {
    token,
    body: { p_company: company },
  });
}

async function noRowsOrDenied(response) {
  if (response.status === 401 || response.status === 403) return;
  assert.equal(response.status, 200);
  const rows = await response.json();
  assert(Array.isArray(rows) && rows.length === 0);
}

let failures = 0;
async function check(label, run) {
  try {
    await run();
    console.log('PASS ' + label);
  } catch {
    failures++;
    console.log('FAIL ' + label);
  }
}

async function main() {
  assert(key?.startsWith('sb_publishable_'));
  const fixtures = JSON.parse(process.env.OHANA_DEV_FIXTURES);
  const { company, buyer, secondBuyer, limitedAdmin, admin, privateObject } = fixtures;
  for (const account of [buyer, secondBuyer, limitedAdmin, admin]) {
    assert(account.email.endsWith('@example.invalid'));
  }
  assert.equal(new Set([buyer.id, secondBuyer.id, limitedAdmin.id, admin.id]).size, 4);
  const tokens = {};
  for (const [label, account] of Object.entries({ buyer, secondBuyer, limitedAdmin, admin })) {
    await check('Auth ' + label, async () => { tokens[label] = await login(account); });
  }
  await check('Public catalog projection', async () => {
    const response = await rpc('web_catalog', company);
    assert(response.ok);
    const catalog = await response.json();
    assert(Object.keys(catalog).every(field =>
      ['name', 'currency', 'logo_path', 'products'].includes(field)));
    for (const product of catalog.products) {
      assert(Object.keys(product).every(field =>
        ['id', 'name', 'description', 'photo_path', 'variants'].includes(field)));
    }
    const variants = catalog.products.flatMap(product => product.variants);
    assert(variants.length > 0);
    for (const variant of variants) {
      assert(Object.keys(variant).every(field =>
        ['id', 'name', 'price', 'availability', 'weight_min', 'weight_max'].includes(field)));
      assert(['Disponible', 'Consultar disponibilidad', 'Agotado'].includes(variant.availability));
    }
  });
  for (const [label, account] of Object.entries({ buyer, secondBuyer })) {
    await check('Own addresses ' + label, async () => {
      assert(tokens[label]);
      const response = await rpc('web_my_addresses', company, tokens[label]);
      assert(response.ok);
      const rows = await response.json();
      assert.deepEqual(rows.map(row => row.id).sort(), [account.addressId]);
    });
  }
  const tables = ['customers', 'inventory_balances', 'formulas', 'suppliers',
    'purchase_funds', 'production_notes'];
  for (const label of ['visitor', 'buyer', 'secondBuyer']) {
    for (const table of tables) {
      await check(label + ' access to ' + table, async () => {
        if (label !== 'visitor') assert(tokens[label]);
        await noRowsOrDenied(await request('/rest/v1/' + table + '?select=company_id', {
          token: tokens[label],
        }));
      });
    }
  }
  await check('Authorized administrative material costs', async () => {
    assert(tokens.admin);
    const response = await rpc('catalog_material_costs', company, tokens.admin);
    assert(response.ok);
    const rows = await response.json();
    assert(Number.isFinite(fixtures.materialCost));
    assert(rows.some(row => row.id === fixtures.materialId &&
      Number(row.unit_cost) === fixtures.materialCost));
  });
  await check('Authorized administrative inventory fixture', async () => {
    assert(tokens.admin);
    assert(Number.isFinite(fixtures.inventoryQuantity));
    const response = await request('/rest/v1/inventory_balances?select=item_id,on_hand', {
      token: tokens.admin,
    });
    assert(response.ok);
    const rows = await response.json();
    assert(rows.some(row => row.item_id === fixtures.inventoryItemId &&
      Number(row.on_hand) === fixtures.inventoryQuantity));
  });
  for (const label of ['buyer', 'secondBuyer', 'limitedAdmin']) {
    await check(label + ' material cost restriction', async () => {
      assert(tokens[label]);
      await noRowsOrDenied(await rpc('catalog_material_costs', company, tokens[label]));
    });
  }
  const objectPath = privateObject.split('/').map(encodeURIComponent).join('/');
  for (const label of ['admin', 'visitor', 'buyer', 'secondBuyer']) {
    await check(label + ' private Storage access', async () => {
      if (label !== 'visitor') assert(tokens[label]);
      const response = await request('/storage/v1/object/authenticated/' + objectPath, {
        token: tokens[label],
      });
      if (label === 'admin') assert(response.ok);
      else assert([400, 401, 403, 404].includes(response.status));
    });
  }
  for (const label of ['visitor', 'buyer', 'secondBuyer']) {
    await check(label + ' cannot use historical checkout', async () => {
      if (label !== 'visitor') assert(tokens[label]);
      const response = await request('/rest/v1/rpc/checkout', {
        token: tokens[label],
        body: { p_company: company, p_key: crypto.randomUUID(), p_data: {} },
      });
      assert([401, 403, 404].includes(response.status));
    });
  }
}

try {
  await main();
} catch {
  failures++;
  console.log('FAIL development test configuration');
}
process.exitCode = failures ? 1 : 0;

