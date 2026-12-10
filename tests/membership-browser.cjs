/* eslint-disable @typescript-eslint/no-require-imports -- Playwright smoke test with fictitious accounts and intercepted APIs only. */
// Start dev server with NEXT_PUBLIC_SUPABASE_URL=https://membership-test.invalid and a fake anon key.
// Run: node tests/membership-browser.cjs
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { randomUUID } = require('node:crypto');
const ts = require('typescript');
const Module = require('node:module');
const mod = new Module('membership');
mod._compile(ts.transpileModule(fs.readFileSync('src/lib/membership.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, 'membership');
const { parseMembershipChange, resolveMembership } = mod.exports;
const adminId = '10000000-0000-4000-8000-000000000001';
const userId = '10000000-0000-4000-8000-000000000002';
const paypalId = '10000000-0000-4000-8000-000000000003';
const adminUser = { id: adminId, aud: 'authenticated', role: 'authenticated', email: 'admin@example.invalid', user_metadata: {}, app_metadata: {}, created_at: '2026-01-01T00:00:00Z' };
const base = { rol: 'user', tipo_plan: 'gratuito', suscripcion_activa: false, fecha_expiracion: null, paypal_subscription_id: null, membership_version: 0, membership_manual: false, membership_payment_method: null, paypal_status: null, paypal_checked_at: null, records_count: 7 };
async function main() {
  fs.mkdirSync('docs/screenshots', { recursive: true });
  const browser = await chromium.launch({ headless: true });
  try {
    for (const [label, viewport] of [['desktop', { width: 1440, height: 1000 }], ['mobile', { width: 390, height: 844 }]]) {
      let users = [
        { ...base, user_id: adminId, display_name: 'Administradora de prueba', email: 'admin@example.invalid', rol: 'admin' },
        { ...base, user_id: userId, display_name: 'Luna de prueba', email: 'luna@example.invalid' },
        { ...base, user_id: paypalId, display_name: 'Sol de prueba', email: 'sol@example.invalid', tipo_plan: 'anual', suscripcion_activa: true, fecha_expiracion: '2099-12-10', paypal_subscription_id: 'I-ABCDEF', paypal_status: 'ACTIVE', paypal_checked_at: new Date().toISOString(), membership_payment_method: 'paypal' },
      ];
      const history = [];
      let writes = 0;
      const context = await browser.newContext({ viewport, serviceWorkers: 'block' });
      await context.routeWebSocket(/.*/, ws => ws.close());
      await context.addInitScript(({ user }) => {
        const exp = Math.floor(Date.now() / 1000) + 3600;
        const token = `${btoa(JSON.stringify({ alg: 'HS256' }))}.${btoa(JSON.stringify({ sub: user.id, exp, aud: 'authenticated', role: 'authenticated' }))}.test`;
        localStorage.setItem('sb-membership-test-auth-token', JSON.stringify({ access_token: token, refresh_token: 'test-refresh', expires_at: exp, expires_in: 3600, token_type: 'bearer', user }));
      }, { user: adminUser });
      await context.route('**/*', async route => {
        const url = new URL(route.request().url());
        const send = body => route.fulfill({ json: body });
        if (url.hostname === 'membership-test.invalid') {
          if (url.pathname === '/auth/v1/user') return send(adminUser);
          if (url.pathname.includes('/rest/v1/perfiles')) return send(users[0]);
          return send([]);
        }
        if (!['localhost', '127.0.0.1'].includes(url.hostname)) return route.abort();
        if (url.pathname === '/api/admin/users') return send({ users });
        if (url.pathname === '/api/admin/memberships') {
          if (route.request().method() === 'GET') {
            const profile = users.find(u => u.user_id === url.searchParams.get('id'));
            return send({ profile, billing: { status: profile.paypal_status, canEdit: !profile.paypal_subscription_id, checkedAt: profile.paypal_checked_at }, history: history.filter(h => h.after_state.user_id === profile.user_id), hasMore: false });
          }
          const change = parseMembershipChange(route.request().postDataJSON());
          const current = users.find(u => u.user_id === change.userId);
          assert.equal(change.version, current.membership_version);
          const profile = { ...current, ...resolveMembership(current, change), membership_version: current.membership_version + 1, membership_manual: true };
          writes++;
          users = users.map(u => u.user_id === profile.user_id ? profile : u);
          history.unshift({ id: randomUUID(), admin_id: adminId, operation: 'edit', reason: change.reason, created_at: new Date().toISOString(), before_state: current, after_state: profile, request_payload: change });
          await new Promise(resolve => setTimeout(resolve, 150));
          return send({ profile });
        }
        return route.continue();
      });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto(process.env.MEMBERSHIP_TEST_URL || 'http://localhost:3108/admin', { waitUntil: 'domcontentloaded', timeout: 90000 });
      await page.getByRole('button', { name: 'Gestionar membresía' }).first().waitFor({ timeout: 90000 });
      const cookies = page.getByRole('button', { name: 'Solo esenciales' });
      await cookies.click();
      await cookies.waitFor({ state: 'hidden' });
      await page.screenshot({ path: `docs/screenshots/memberships-${label}.png`, fullPage: true });
      await page.getByRole('textbox', { name: 'Buscar por nombre o correo' }).fill('luna');
      await page.getByRole('button', { name: 'Gestionar membresía' }).click();
      const dialog = page.getByRole('dialog');
      await dialog.getByRole('combobox').first().waitFor();
      await dialog.getByRole('button', { name: 'Cerrar gestor de membresía' }).focus();
      for (let tab = 0; tab < 14; tab++) {
        await page.keyboard.press('Tab');
        assert.equal(await dialog.evaluate(node => node.contains(document.activeElement)), true);
      }
      await dialog.getByRole('combobox').first().selectOption('mensual');
      await dialog.evaluate(node => { node.scrollTop = 0; });
      await page.screenshot({ path: `docs/screenshots/membership-form-${label}.png` });
      await dialog.getByLabel('Motivo de la modificación').fill('Regalo de bienvenida de prueba');
      await dialog.getByRole('button', { name: 'Revisar cambios' }).click();
      await dialog.getByRole('button', { name: 'Confirmar y guardar' }).waitFor();
      await page.screenshot({ path: `docs/screenshots/membership-editor-${label}.png` });
      await dialog.locator('form').evaluate(form => { form.requestSubmit(); form.requestSubmit(); });
      await dialog.waitFor({ state: 'hidden' });
      assert.equal(writes, 1);
      await page.getByRole('button', { name: 'Gestionar membresía' }).click();
      await dialog.getByText('Regalo de bienvenida de prueba', { exact: true }).waitFor();
      await dialog.getByRole('button', { name: '+3 meses', exact: true }).click();
      await dialog.getByLabel('Motivo de la modificación').fill('Ampliación de regalo de prueba');
      await dialog.getByRole('button', { name: 'Revisar cambios' }).click();
      await dialog.getByRole('button', { name: 'Confirmar y guardar' }).click();
      await dialog.waitFor({ state: 'hidden' });
      assert.equal(writes, 2);
      await page.getByRole('button', { name: 'Gestionar membresía' }).click();
      await dialog.getByLabel('Conceder Premium sin vencimiento').check();
      await dialog.getByLabel('Confirmo expresamente').check();
      await dialog.getByLabel('Motivo de la modificación').fill('Acceso de prueba sin vencimiento');
      await dialog.getByRole('button', { name: 'Revisar cambios' }).click();
      await dialog.getByRole('button', { name: 'Confirmar y guardar' }).click();
      await dialog.waitFor({ state: 'hidden' });
      assert.equal(users.find(u => u.user_id === userId).fecha_expiracion, null);
      await page.getByRole('textbox', { name: 'Buscar por nombre o correo' }).fill('sol');
      await page.getByRole('button', { name: 'Gestionar membresía' }).click();
      await dialog.getByText('Suscripción vinculada a PayPal: ACTIVE.').waitFor();
      assert.equal(await dialog.getByRole('button', { name: 'Revisar cambios' }).isDisabled(), true);
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'hidden' });
      assert.equal(await page.getByRole('button', { name: 'Gestionar membresía' }).evaluate(node => node === document.activeElement), true);
      await page.getByRole('textbox', { name: 'Buscar por nombre o correo' }).fill('');
      await page.getByRole('combobox', { name: 'Filtrar por plan' }).selectOption('anual');
      assert.equal(await page.getByRole('button', { name: 'Gestionar membresía' }).count(), 1);
      assert.deepEqual(errors, []);
      await context.close();
      console.log(`${label}: search, filters, monthly grant, extension, unlimited confirmation, history, PayPal lock, Escape/focus passed; ${writes} saves.`);
    }
  } finally { await browser.close(); }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
