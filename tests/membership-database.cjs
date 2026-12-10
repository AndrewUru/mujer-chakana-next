/* eslint-disable @typescript-eslint/no-require-imports -- Optional isolated PostgreSQL integration harness. */
// Run: node --test tests/membership-database.cjs
// Install test-only engine: npm install --prefix node_modules/.membership-test-tools --no-save --package-lock=false @electric-sql/pglite
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { randomUUID } = require('node:crypto');
const { PGlite } = require('../node_modules/.membership-test-tools/node_modules/@electric-sql/pglite');

test('membership migration on isolated PostgreSQL: atomicity, authorization, retries and billing', async t => {
  const db = new PGlite();
  const adminId = randomUUID(), userId = randomUUID(), secondId = randomUUID();
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth;
      create function auth.role() returns text language sql as $$ select current_setting('request.jwt.claim.role', true) $$;
      create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
      create table public.perfiles (user_id uuid primary key, rol text default 'user', display_name text, personal_note text, tipo_plan text default 'gratuito', suscripcion_activa boolean default false, fecha_expiracion date, paypal_subscription_id text);
      create unique index on public.perfiles(paypal_subscription_id) where paypal_subscription_id is not null;
      create function public.shop_is_admin() returns boolean language sql security definer as $$ select exists(select 1 from public.perfiles where user_id=auth.uid() and rol='admin') $$;
      create function public.perfiles_protect_billing() returns trigger language plpgsql as $$ begin return new; end $$;
      create trigger perfiles_protect_billing before insert or update on public.perfiles for each row execute function public.perfiles_protect_billing();
      grant usage on schema public,auth to anon,authenticated,service_role;
      grant select,update,insert on public.perfiles to authenticated, service_role;
      create table public.registros(user_id uuid, body text);
      insert into public.perfiles(user_id,rol,display_name,personal_note) values ('${adminId}','admin','Admin ficticia','privado'),('${userId}','user','Usuaria ficticia','no tocar'),('${secondId}','user','Otra ficticia','no tocar');
      insert into public.registros values ('${userId}','diario ficticio que se conserva');
    `);
    await db.exec(fs.readFileSync('supabase/migrations/202612100001_membership_management.sql', 'utf8'));
    await db.exec(`set request.jwt.claim.role='service_role';`);
    const profile = async (id = userId) => (await db.query('select * from public.perfiles where user_id=$1', [id])).rows[0];
    const request = async (patch = {}) => ({ userId, requestId: randomUUID(), version: (await profile()).membership_version, plan: 'mensual', active: true, expiry: '2099-01-31', unlimited: false, confirmUnlimited: false, months: 0, reason: 'Prueba de acceso administrativo', paymentMethod: 'unknown', paymentReference: '', ...patch });
    const save = (req, state = { tipo_plan: req.plan, suscripcion_activa: req.active, fecha_expiracion: req.expiry }, billing = null, actor = adminId) => db.query('select public.admin_change_membership($1,$2::jsonb,$3::jsonb,$4) as result', [actor, JSON.stringify(req), JSON.stringify(state), billing]);
    const sync = async (p, status, id = 'I-ABCDEF', claim = false) => db.query('select public.sync_paypal_membership($1,$2,$3,$4,$5,$6,$7) as result', [p.user_id, p.membership_version, id, status, 'mensual', '2099-01-31', claim]);
    await t.test('one atomic audit with before/after; no personal records changed', async () => {
      const req = await request();
      await save(req);
      const after = await profile();
      assert.equal(after.tipo_plan, 'mensual'); assert.equal(after.suscripcion_activa, true);
      assert.equal(after.personal_note, 'no tocar'); assert.equal(after.membership_payment_method, null);
      assert.equal((await db.query('select body from public.registros')).rows[0].body, 'diario ficticio que se conserva');
      const audit = (await db.query('select * from public.membership_audit')).rows;
      assert.equal(audit.length, 1); assert.equal(audit[0].admin_id, adminId);
      assert.equal(audit[0].before_state.tipo_plan, 'gratuito'); assert.equal(audit[0].after_state.tipo_plan, 'mensual');
      await save(req); assert.equal((await db.query('select * from public.membership_audit')).rows.length, 1);
      await assert.rejects(() => save({ ...req, reason: 'Different payload same request' }), e => e.code === '40001');
      await assert.rejects(() => save({ ...req, requestId: randomUUID() }), e => e.code === '40001');
    });
    await t.test('audit insertion failure rolls membership back', async () => {
      const before = await profile();
      await db.exec(`create function public.reject_test_audit() returns trigger language plpgsql as $$ begin raise exception 'test audit unavailable'; end $$; create trigger reject_test_audit before insert on public.membership_audit for each row execute function public.reject_test_audit();`);
      await assert.rejects(() => request({ plan: 'anual' }).then(req => save(req)), /test audit unavailable/);
      assert.deepEqual(await profile(), before);
      await db.exec('drop trigger reject_test_audit on public.membership_audit; drop function public.reject_test_audit();');
    });
    await t.test('plan switches, explicit expiry, unlimited, Bizum evidence and free', async () => {
      for (const plan of ['anual','mensual']) { await save(await request({ plan })); assert.equal((await profile()).tipo_plan, plan); }
      await save(await request({ unlimited: true, confirmUnlimited: true, expiry: null }));
      assert.equal((await profile()).fecha_expiracion, null);
      await save(await request({ paymentMethod: 'bizum', paymentReference: 'TEST-123' }));
      assert.equal((await profile()).membership_payment_method, 'bizum');
      await save(await request({ plan: 'gratuito', active: false, expiry: null }));
      assert.equal((await profile()).suscripcion_activa, false);
      assert.equal((await profile()).tipo_plan, 'gratuito');
    });
    await t.test('ordinary user cannot call RPC, bypass trigger or read/edit audit', async () => {
      await assert.rejects(() => request().then(req => save(req, undefined, null, secondId)), e => e.code === '42501');
      await db.exec(`set role authenticated; set request.jwt.claim.role='authenticated'; set request.jwt.claim.sub='${secondId}';`);
      await assert.rejects(() => db.query('select public.expire_membership($1,0)', [userId]), e => e.code === '42501');
      await assert.rejects(() => db.query('update public.perfiles set suscripcion_activa=true where user_id=$1', [secondId]), e => e.code === '42501');
      assert.equal((await db.query('select * from public.membership_audit')).rows.length, 0);
      await assert.rejects(() => db.query("update public.membership_audit set reason='tampered'"), e => e.code === '42501');
      await db.exec(`set request.jwt.claim.sub='${adminId}';`);
      assert.ok((await db.query('select * from public.membership_audit')).rows.length > 0);
      await assert.rejects(() => db.query('update public.perfiles set membership_manual=false where user_id=$1', [userId]), e => e.code === '42501');
      await db.exec(`reset role; set request.jwt.claim.role='service_role';`);
    });
    await t.test('PayPal active blocks manual changes; terminal links are preserved; late events cannot override manual grants', async () => {
      await sync(await profile(secondId), 'ACTIVE');
      let p = await profile(secondId);
      const req = await request({ userId: secondId, version: p.membership_version });
      await assert.rejects(() => save(req, undefined, 'ACTIVE'), e => e.code === '40001');
      await sync(p, 'CANCELLED'); p = await profile(secondId);
      await save({ ...req, version: p.membership_version }, undefined, 'CANCELLED');
      p = await profile(secondId);
      assert.equal(p.paypal_subscription_id, 'I-ABCDEF'); assert.equal(p.membership_manual, true);
      await sync(p, 'EXPIRED');
      assert.equal((await profile(secondId)).suscripcion_activa, true);
      assert.equal((await profile(secondId)).fecha_expiracion.toISOString().slice(0, 10), '2099-01-31');
      await assert.rejects(() => sync(p, 'ACTIVE'), e => e.code === '40001');
      await assert.rejects(async () => sync(await profile(secondId), 'ACTIVE', 'I-SECOND'), e => e.code === '40001');
    });
    await t.test('cron cannot expire a concurrent extension; actual expiry retains history and plan', async () => {
      await db.query("update public.perfiles set tipo_plan='mensual',suscripcion_activa=true,fecha_expiracion='2001-01-01' where user_id=$1", [userId]);
      const old = await profile();
      await save(await request());
      assert.equal((await db.query('select public.expire_membership($1,$2) as expired', [userId, old.membership_version])).rows[0].expired, false);
      assert.equal((await profile()).suscripcion_activa, true);
      await db.query("update public.perfiles set fecha_expiracion='2001-01-01' where user_id=$1", [userId]);
      assert.equal((await db.query('select public.expire_membership($1,$2) as expired', [userId, (await profile()).membership_version])).rows[0].expired, true);
      assert.equal((await profile()).tipo_plan, 'mensual'); assert.equal((await profile()).fecha_expiracion.toISOString().slice(0, 10), '2001-01-01');
    });
    await t.test('new commercial subscription needs explicit claim and ended prior billing', async () => {
      await save(await request({ userId: secondId, version: (await profile(secondId)).membership_version, plan: 'gratuito', active: false, expiry: null }), undefined, 'EXPIRED');
      await sync(await profile(secondId), 'ACTIVE', 'I-SECOND', true);
      const p = await profile(secondId);
      assert.equal(p.paypal_subscription_id, 'I-SECOND'); assert.equal(p.membership_manual, false);
      await assert.rejects(() => sync(p, 'ACTIVE', 'I-THIRD1', true), e => e.code === '40001');
    });
  } finally { await db.close(); }
});
