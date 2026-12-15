/* eslint-disable @typescript-eslint/no-require-imports -- Same standalone TypeScript harness as the domain tests. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const Module = require('node:module');
function load(file, mocks = {}) {
  const filename = path.resolve(file);
  const mod = new Module(filename, module);
  mod.paths = module.paths;
  mod.require = name => name in mocks ? mocks[name] : name === 'server-only' ? {} : name.startsWith('@/') ? load(`src/${name.slice(2)}.ts`, mocks) : require(name);
  mod._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, target: ts.ScriptTarget.ES2020 } }).outputText, filename);
  return mod.exports;
}
const domain = load('src/lib/membership.ts');
const { parseMembershipChange: parse, resolveMembership: resolve, addCalendarMonths, membershipStatus, billingAllowsManual } = domain;
const id = '10000000-0000-4000-8000-000000000001';
const free = { user_id: id, tipo_plan: 'gratuito', suscripcion_activa: false, fecha_expiracion: null, paypal_subscription_id: null, membership_version: 0, membership_manual: false };
const change = (patch = {}) => ({ userId: id, version: 0, requestId: '20000000-0000-4000-8000-000000000001', plan: 'mensual', active: true, expiry: null, unlimited: false, confirmUnlimited: false, months: 0, reason: 'Periodo de regalo', paymentMethod: 'unknown', paymentReference: '', ...patch });
test('calendar periods clamp February, leap years and year rollover', () => {
  assert.equal(addCalendarMonths('2024-01-31', 1), '2024-02-29');
  assert.equal(addCalendarMonths('2023-01-31', 1), '2023-02-28');
  assert.equal(addCalendarMonths('2024-02-29', 12), '2025-02-28');
  assert.equal(addCalendarMonths('2026-12-31', 3), '2027-03-31');
});
test('free to monthly or annual uses natural periods; monthly and annual share access', () => {
  assert.deepEqual(resolve(free, parse(change()), '2024-01-31'), { tipo_plan: 'mensual', suscripcion_activa: true, fecha_expiracion: '2024-02-29' });
  assert.equal(resolve(free, parse(change({ plan: 'anual' })), '2024-02-29').fecha_expiracion, '2025-02-28');
});
test('switches preserve granted period in both directions; explicit date wins', () => {
  for (const [from, to] of [['mensual', 'anual'], ['anual', 'mensual']]) {
    const current = { ...free, tipo_plan: from, suscripcion_activa: true, fecha_expiracion: '2027-06-30' };
    assert.equal(resolve(current, parse(change({ plan: to })), '2026-12-10').fecha_expiracion, '2027-06-30');
    assert.equal(resolve(current, parse(change({ plan: to, expiry: '2027-01-01' })), '2026-12-10').fecha_expiracion, '2027-01-01');
  }
  assert.equal(resolve({ ...free, tipo_plan: 'mensual', fecha_expiracion: '2025-01-31' }, parse(change({ plan: 'anual', active: false })), '2026-12-10').fecha_expiracion, '2025-01-31');
});
test('extensions start at valid expiry, otherwise today; free and inactive are consistent', () => {
  assert.equal(resolve({ ...free, fecha_expiracion: '2027-01-31' }, parse(change({ months: 1 })), '2026-12-10').fecha_expiracion, '2027-02-28');
  assert.equal(resolve({ ...free, fecha_expiracion: '2025-01-01' }, parse(change({ months: 3 })), '2026-12-10').fecha_expiracion, '2027-03-10');
  assert.deepEqual(resolve(free, parse(change({ plan: 'gratuito', active: false }))), { tipo_plan: 'gratuito', suscripcion_activa: false, fecha_expiracion: null });
  assert.equal(resolve(free, parse(change({ active: false }))).suscripcion_activa, false);
});
test('unlimited access requires explicit confirmation, active Premium and no conflicting expiry', () => {
  assert.throws(() => parse(change({ unlimited: true })));
  assert.throws(() => parse(change({ unlimited: true, confirmUnlimited: true, expiry: '2027-01-01' })));
  assert.equal(resolve(free, parse(change({ unlimited: true, confirmUnlimited: true }))).fecha_expiracion, null);
});
test('strict validation rejects escalation, invalid dates, fake Bizum and unknown fields', () => {
  for (const patch of [{ rol: 'admin' }, { expiry: '2026-02-30' }, { months: '1' }, { version: -1 }, { reason: 'a' }, { paymentMethod: 'bizum' }, { plan: 'gratuito' }, { active: 'true' }, { months: 3, expiry: '2027-01-01' }]) assert.throws(() => parse(change(patch)));
  assert.equal(parse(change({ paymentMethod: 'bizum', paymentReference: 'Referencia de prueba' })).paymentMethod, 'bizum');
  assert.throws(() => resolve(free, parse(change({ expiry: '2020-01-01' })), '2026-12-10'));
});
test('expiry is inclusive and uncertain/suspended/active billing fails closed', () => {
  const p = { ...free, tipo_plan: 'mensual', suscripcion_activa: true, fecha_expiracion: '2026-12-10' };
  assert.equal(membershipStatus(p, '2026-12-10'), 'activa');
  assert.equal(membershipStatus(p, '2026-12-11'), 'vencida');
  for (const state of [null, 'ACTIVE', 'APPROVED', 'APPROVAL_PENDING', 'SUSPENDED']) assert.equal(billingAllowsManual(state), false);
  assert.equal(billingAllowsManual('CANCELLED'), true);
  assert.equal(billingAllowsManual('EXPIRED'), true);
});
test('real requireAdmin verifies server token and role; no token, invalid token and user role rejected', async () => {
  const auth = load('src/lib/supabaseAdmin.ts');
  await assert.rejects(() => auth.requireAdmin(new Request('https://test.local')), e => e.status === 401);
  const oldUrl = process.env.NEXT_PUBLIC_SUPABASE_URL, oldKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test.invalid'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'test';
  try {
    for (const [user, role, status] of [[null, null, 401], [{ id }, 'user', 403], [{ id }, 'admin', 200]]) {
      const verified = load('src/lib/supabaseAdmin.ts', { '@supabase/supabase-js': { createClient: () => ({ auth: { getUser: async token => { assert.equal(token, 'test-token'); return { data: { user }, error: null }; } }, from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { rol: role } }) }) }) }) }) } });
      const run = () => verified.requireAdmin(new Request('https://test.local', { headers: { authorization: 'Bearer test-token' } }));
      if (status === 200) assert.equal((await run()).callerId, id); else await assert.rejects(run, e => e.status === status);
    }
  } finally {
    if (oldUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL; else process.env.NEXT_PUBLIC_SUPABASE_URL = oldUrl;
    if (oldKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY; else process.env.SUPABASE_SERVICE_ROLE_KEY = oldKey;
  }
});
test('admin POST blocks active PayPal and stale edits without mutation', async () => {
  class AuthError extends Error { constructor(message, status) { super(message); this.status = status; } }
  for (const [version, canEdit] of [[1, true], [0, false]]) {
    let writes = 0;
    const route = load('src/app/api/admin/memberships/route.ts', {
      '@/lib/supabaseAdmin': { AdminAuthError: AuthError, requireAdmin: async () => ({ callerId: id, admin: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }) }), rpc: async () => { writes++; } } }) },
      '@/lib/membershipServer': { readMembership: async () => ({ ...free, membership_version: version }), inspectBilling: async () => ({ canEdit }) },
    });
    const response = await route.POST(new Request('https://test.local', { method: 'POST', body: JSON.stringify(change()) }));
    assert.equal(response.status, 409); assert.equal(writes, 0);
  }
});
test('webhook verifies signature and refetches live state; never trusts old event status', async () => {
  let synced = null;
  const route = load('src/app/api/paypal/webhook/route.ts', {
    '@/lib/supabaseAdmin': { serviceClient: () => ({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { user_id: id } }) }) }) }) }) },
    '@/lib/paypal': { verifyWebhook: async () => true, isSubscriptionId: () => true, getSubscription: async () => ({ id: 'I-ABCDEF', status: 'CANCELLED', custom_id: id }) },
    '@/lib/membershipServer': { readMembership: async () => free, syncBilling: async (_a, _p, subscription) => { synced = subscription; } },
  });
  const response = await route.POST(new Request('https://test.local', { method: 'POST', body: JSON.stringify({ event_type: 'BILLING.SUBSCRIPTION.ACTIVATED', resource: { id: 'I-ABCDEF', status: 'ACTIVE' } }) }));
  assert.equal(response.status, 200); assert.equal(synced.status, 'CANCELLED');
});
test('cron validates secret before accessing any data', async () => {
  process.env.CRON_SECRET = 'test-cron-secret';
  const route = load('src/app/api/cron/suscripciones/route.ts', { '@/lib/supabaseAdmin': { serviceClient: () => { throw new Error('must not access'); } } });
  assert.equal((await route.GET(new Request('https://test.local'))).status, 401);
  delete process.env.CRON_SECRET;
});
test('admin endpoint recomputes changes and supplies the verified admin to the atomic RPC', async () => {
  let written;
  const route = load('src/app/api/admin/memberships/route.ts', {
    '@/lib/supabaseAdmin': { AdminAuthError: class extends Error {}, requireAdmin: async () => ({ callerId: id, admin: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }) }), rpc: async (name, args) => { written = { name, args }; return { data: { ...free, ...args.p_next, membership_version: 1 } }; } } }) },
    '@/lib/membershipServer': { readMembership: async () => free, inspectBilling: async () => ({ canEdit: true, status: null }) },
  });
  const response = await route.POST(new Request('https://test.local', { method: 'POST', body: JSON.stringify(change({ months: 3 })) }));
  assert.equal(response.status, 200);
  assert.equal(written.name, 'admin_change_membership'); assert.equal(written.args.p_admin, id);
  assert.equal(written.args.p_next.fecha_expiracion, addCalendarMonths(domain.utcToday(), 3));
  assert.equal((await response.json()).profile.membership_version, 1);
});
test('cancellation needs an explicit confirmation; unlinked access causes no commercial calls', async () => {
  let calls = 0;
  const route = load('src/app/api/suscripcion/cancelar/route.ts', {
    '@/lib/supabaseAdmin': { AdminAuthError: class extends Error {}, requireUser: async () => ({ user: { id }, admin: {} }) },
    '@/lib/membershipServer': { readMembership: async () => free },
    '@/lib/paypal': { PayPalError: class extends Error {}, getSubscription: async () => { calls++; }, cancelSubscription: async () => { calls++; } },
  });
  assert.equal((await route.POST(new Request('https://test.local', { method: 'POST', body: '{}' }))).status, 400);
  assert.equal((await route.POST(new Request('https://test.local', { method: 'POST', body: '{"confirm":true}' }))).status, 409);
  assert.equal(calls, 0);
});
test('PWA bypasses sensitive responses and removes old copies without deleting assets', async () => {
  let options;
  load('next.config.ts', {
    'next-pwa': opts => { options = opts; return config => config; },
    'next-pwa/cache': [],
    './src/lib/shop/config': { SHOP_ENABLED: false },
  });
  const rule = options.runtimeCaching[0];
  assert.equal(rule.handler, 'NetworkOnly');
  const sensitive = ['https://test.local/api/admin/users', 'https://test.local/api/admin/memberships?id=test', 'https://test.local/api/suscripcion/activar', 'https://test.invalid/rest/v1/perfiles?select=*'];
  for (const url of sensitive) assert.equal(rule.urlPattern.test(url), true);
  const assets = ['https://test.local/logo.svg', 'https://test.local/_next/chunk.js'];
  for (const url of assets) assert.equal(rule.urlPattern.test(url), false);
  let activate, completed;
  const deleted = [];
  require('node:vm').runInNewContext(fs.readFileSync('public/membership-cache-cleanup.js', 'utf8'), {
    self: { addEventListener: (name, callback) => { assert.equal(name, 'activate'); activate = callback; } },
    caches: { keys: async () => ['apis'], open: async () => ({ keys: async () => [...sensitive, ...assets].map(url => ({ url })), delete: async request => { deleted.push(request.url); } }) },
  });
  activate({ waitUntil: promise => { completed = promise; } });
  await completed;
  assert.deepEqual(deleted, sensitive);
});
