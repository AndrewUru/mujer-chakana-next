/* eslint-disable @typescript-eslint/no-require-imports -- Standalone browser regression test. */
const { chromium } = require('playwright');
const { loadEnvConfig } = require('@next/env');
const assert = require('node:assert/strict');

loadEnvConfig(process.cwd());
const baseURL = process.env.TEST_BASE_URL || 'http://localhost:3005';
const supabaseURL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ref = new URL(supabaseURL).hostname.split('.')[0];
const user = { id: '77777777-7777-4777-8777-777777777777', aud: 'authenticated', role: 'authenticated', email: 'cycle-test@example.invalid', app_metadata: {}, user_metadata: {} };
const token = [Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url'), Buffer.from(JSON.stringify({ sub: user.id, exp: 4102444800, role: 'authenticated' })).toString('base64url'), 'fixture'].join('.');

(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const context = await browser.newContext({ timezoneId: 'Europe/Madrid', reducedMotion: 'no-preference', viewport: { width: 1280, height: 1000 } });
    await context.addCookies([{ name: 'cookie_consent', value: 'rejected', url: baseURL }]);
    await context.addInitScript(({ ref, user, token }) => localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify({ access_token: token, refresh_token: 'fixture', expires_at: 4102444800, expires_in: 3600, token_type: 'bearer', user })), { ref, user, token });
    let preferences = { modalidad: 'ambos', inicio_menstrual: '2026-11-19', recorrido_inicio: '2026-12-04', duracion_ciclo: null, ciclo_irregular: false, fase_declarada: null, fase_declarada_fecha: null, camino: null, intencion: '', zona_horaria: 'Europe/Madrid', consentimiento_corporal: true };
    let saved;
    // Intercept every Supabase call: this test never changes a real account.
    await context.route(`${supabaseURL}/**`, async route => {
      const request = route.request();
      const url = new URL(request.url());
      const single = request.headers().accept?.includes('vnd.pgrst.object');
      let body = [];
      if (url.pathname.endsWith('/auth/v1/user')) body = user;
      else if (url.pathname.endsWith('/rest/v1/rpc/guardar_experiencia')) {
        saved = request.postDataJSON();
        preferences = saved.p_preferencias;
        body = null;
      } else if (url.pathname.endsWith('/rest/v1/perfiles')) {
        const profile = { user_id: user.id, display_name: 'Prueba', email: user.email, fecha_inicio: preferences.inicio_menstrual, avatar_url: null, perfil_completo: true, suscripcion_activa: true, tipo_plan: 'gratuito' };
        body = single ? profile : [profile];
      } else if (url.pathname.endsWith('/rest/v1/preferencias_ciclicas')) {
        body = single ? preferences : [preferences];
      } else if (url.pathname.endsWith('/rest/v1/mujer_chakana')) {
        const days = Array.from({ length: 28 }, (_, i) => ({ id: i + 1, dia_ciclo: i + 1, semana: Math.floor(i / 7) + 1, arquetipo: `Arquetipo ${i + 1}`, descripcion: 'Descripción de prueba', elemento: ['Agua', 'Tierra', 'Fuego', 'Cielo'][Math.floor(i / 7)], imagen_url: null, audio_url: null, ritual_pdf: null, tip_extra: null }));
        const filter = url.searchParams.get('dia_ciclo');
        const selected = filter ? days.filter(day => day.dia_ciclo === Number(filter.slice(3))) : days;
        body = single ? selected[0] : selected;
      }
      await route.fulfill({ status: 200, json: body });
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(30000);
    await page.clock.setFixedTime(new Date('2026-12-04T12:00:00Z'));

    const path = require('node:path');
    const os = require('node:os');
    const shaderErrors = [];
    page.on('console', message => { if (/shader error|VALIDATE_STATUS|GL_INVALID/i.test(message.text())) shaderErrors.push(message.text()); });
    await page.goto(baseURL + '/moonboard', { waitUntil: 'domcontentloaded', timeout: 120000 });
    const surface = page.locator('[class*="observatory_surface"]');
    await surface.scrollIntoViewIfNeeded();
    const canvas = page.locator('canvas[data-cloud-scene]');
    await canvas.waitFor();
    await page.waitForTimeout(1200);
    assert.equal(await canvas.getAttribute('hidden'), null);
    const movingA = await canvas.screenshot();
    await page.waitForTimeout(800);
    const movingB = await canvas.screenshot();
    assert.equal(movingA.equals(movingB), false, 'Clouds should drift');
    await page.getByRole('button', { name: 'Pausar movimiento lunar' }).click();
    await surface.scrollIntoViewIfNeeded();
    await page.waitForTimeout(150);
    const pausedA = await canvas.screenshot();
    await page.waitForTimeout(350);
    const pausedB = await canvas.screenshot();
    assert.equal(pausedA.equals(pausedB), true, 'Pause must stop clouds');
    await surface.screenshot({path: path.join(os.tmpdir(), 'moonboard-clouds-desktop.png')});
    await page.getByRole('button', { name: 'Seleccionar d?a 15', exact: true }).click();
    assert.equal(await page.getByRole('button', { name: 'Seleccionar d?a 15', exact: true }).getAttribute('aria-pressed'), 'true');
    console.log('PASS animated clouds, pause and day selection');
    await page.emulateMedia({reducedMotion: 'reduce'});
    await canvas.waitFor({state: 'detached'});
    await page.setViewportSize({width: 375, height: 850});
    await surface.scrollIntoViewIfNeeded();
    await page.locator('[class*="cloudFallback"]').waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await surface.screenshot({path: path.join(os.tmpdir(), 'moonboard-clouds-mobile.png')});
    console.log('PASS reduced motion and mobile fallback');
    await page.addInitScript(() => {
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type, ...args) {
        return String(type).includes('webgl') ? null : getContext.call(this, type, ...args);
      };
    });
    await page.emulateMedia({reducedMotion: 'no-preference'});
    await page.reload({waitUntil:'domcontentloaded'});
    await surface.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector('canvas[data-cloud-scene]')?.hidden === true);
    await page.locator('[class*="cloudFallback"]').waitFor();
    assert.deepEqual(errors, []);
    assert.deepEqual(shaderErrors, []);
    console.log('PASS WebGL fallback; no runtime or shader errors');
    await context.close();
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
