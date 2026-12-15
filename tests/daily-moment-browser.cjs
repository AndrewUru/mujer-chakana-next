/* eslint-disable @typescript-eslint/no-require-imports -- Browser fixtures prevent real account writes. */
const { chromium } = require('playwright');
const { loadEnvConfig } = require('@next/env');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
loadEnvConfig(process.cwd());
const base = process.env.TEST_BASE_URL || 'http://localhost:3131';
const api = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ref = new URL(api).hostname.split('.')[0];
const user = { id: '77777777-7777-4777-8777-777777777777', aud: 'authenticated', role: 'authenticated', email: 'fixture@example.invalid', app_metadata: { provider: 'email' }, user_metadata: {} };
const token = [Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url'), Buffer.from(JSON.stringify({ sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600, role: 'authenticated' })).toString('base64url'), 'fixture'].join('.');
const key = `ginergetica:daily-moment:v1:${user.id}`;
const output = path.join(os.tmpdir(), 'daily-moment-review');
fs.mkdirSync(output, { recursive: true });

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const width of [1440, 390, 320]) {
      const context = await browser.newContext({ viewport: { width, height: 1000 }, timezoneId: 'Europe/Madrid', reducedMotion: 'reduce', serviceWorkers: 'block' });
      await context.addCookies([{ name: 'cookie_consent', value: 'rejected', url: base }, { name: 'sb-access-token', value: token, url: base }]);
      await context.addInitScript(({ ref, user, token }) => localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify({ access_token: token, refresh_token: 'fixture', expires_at: Math.floor(Date.now() / 1000) + 3600, expires_in: 3600, token_type: 'bearer', user })), { ref, user, token });
      let writes = 0;
      await context.route(`${api}/**`, async route => {
        const request = route.request(), url = new URL(request.url()), object = request.headers().accept?.includes('vnd.pgrst.object');
        if (process.env.DEBUG_MOMENT) console.log('fixture', request.method(), url.pathname);
        let body = [];
        if (request.method() !== 'GET' && request.method() !== 'OPTIONS') writes++;
        if (url.pathname.endsWith('/auth/v1/user')) body = user;
        else if (url.pathname.endsWith('/rest/v1/perfiles')) { const profile = { user_id: user.id, fecha_inicio: null, display_name: 'Lucía', avatar_url: null, suscripcion_activa: false }; body = object ? profile : [profile]; }
        else if (url.pathname.endsWith('/rest/v1/preferencias_ciclicas')) { const preferences = { user_id: user.id, modalidad: 'lunar', recorrido_inicio: '2026-12-01', inicio_menstrual: null, camino: null, intencion: '', zona_horaria: 'Europe/Madrid' }; body = object ? preferences : [preferences]; }
        else if (url.pathname.endsWith('/rest/v1/mujer_chakana')) {
          const n = Number(url.searchParams.get('dia_ciclo')?.replace('eq.', '')) || 5;
          const archetype = { id: String(n), dia_ciclo: n, arquetipo: 'La Semilla', descripcion: 'Una invitación para observar.', elemento: 'Agua', imagen_url: null };
          body = object ? archetype : [archetype];
        }
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
      });
      let aiCalls = 0;
      await context.route('**/api/generar-mensaje', route => { aiCalls++; return route.abort(); });
      await context.route('**/api/chat', route => { aiCalls++; return route.abort(); });
      const page = await context.newPage(), errors = [];
      page.on('pageerror', error => errors.push(error.message));
      if (process.env.DEBUG_MOMENT) page.on('console', message => { if (message.type() === 'error') console.log('browser', message.text().replace(/eyJ[^\s]+/g, '[redacted]')); });
      page.setDefaultTimeout(30000);
      await page.goto(`${base}/dashboard`, { timeout: 120000 });
      const panel = page.getByTestId('daily-moment');
      await panel.getByRole('heading', { name: '¿Cómo estás hoy?', exact: true }).waitFor();
      const submit = panel.getByRole('button', { name: 'Encontrar mi momento' });
      const next = panel.getByRole('button', { name: 'Continuar', exact: true });
      assert.equal(await next.isDisabled(), true);
      await panel.getByRole('radio', { name: 'Con poca energía', exact: true }).check();
      await next.click();
      assert.equal(await panel.getByRole('radio', { name: 'Inquieta' }).count(), 0);
      assert.equal(await submit.isDisabled(), true);
      await panel.getByRole('button', { name: 'Volver', exact: true }).click();
      assert.equal(await panel.getByRole('radio', { name: 'Con poca energía' }).isChecked(), true);
      await next.click();
      await panel.getByRole('radio', { name: 'Bajar el ritmo', exact: true }).check();
      await page.screenshot({ path: path.join(output, `questions-${width}.png`), fullPage: false });
      await submit.click();
      await panel.getByRole('heading', { name: 'Una pausa para ti', exact: true }).waitFor();
      assert.ok((await panel.textContent()).includes('hoy tienes poca energía'));
      assert.equal(await panel.locator('h2').evaluate(element => element === document.activeElement), true, 'focus follows the new stage');
      await panel.screenshot({ path: path.join(output, `proposal-${width}.png`) });
      await panel.getByRole('button', { name: 'Empezar mi pausa' }).click();
      await panel.getByRole('button', { name: 'Pausar', exact: true }).click();
      const paused = await panel.getByRole('timer').textContent();
      await page.waitForTimeout(1100);
      assert.equal(await panel.getByRole('timer').textContent(), paused);
      await panel.getByRole('button', { name: 'Continuar', exact: true }).click();
      await page.waitForTimeout(1100);
      assert.notEqual(await panel.getByRole('timer').textContent(), paused);
      await panel.getByRole('button', { name: 'Volver a la propuesta' }).click();
      await panel.getByRole('button', { name: 'Elegir otra cosa' }).click();
      await panel.getByRole('heading', { name: 'Lo que puede esperar' }).waitFor();
      await panel.getByRole('button', { name: 'Empezar a escribir' }).click();
      await panel.getByRole('textbox').fill('Puedo dejar esa tarea para mañana.');
      await panel.screenshot({ path: path.join(output, `writing-${width}.png`) });
      await panel.getByRole('button', { name: 'Terminar mi momento' }).click();
      await panel.getByText('Tu momento de hoy, completo').waitFor();
      await panel.getByText('Volver a mis palabras', { exact: true }).click();
      assert.ok((await panel.textContent()).includes('Puedo dejar esa tarea para mañana.'));
      const stored = JSON.parse(await page.evaluate(key => localStorage.getItem(key), key));
      assert.deepEqual(Object.keys(stored).sort(), ['date', 'momentId']);
      assert.equal(stored.momentId, 'set-aside');
      await page.reload();
      await panel.getByText('Tu momento de hoy, completo').waitFor();
      assert.equal(await panel.getByText('Volver a mis palabras', { exact: true }).count(), 0);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'no horizontal overflow');
      await panel.getByRole('button', { name: 'Dedicarme otro momento' }).click();
      await panel.getByRole('radio', { name: 'Tranquila', exact: true }).check();
      await next.click();
      await panel.getByRole('radio', { name: 'Ordenar mis ideas', exact: true }).check();
      await submit.click();
      await panel.getByRole('heading', { name: 'Una cosa a la vez' }).waitFor();
      await panel.getByRole('button', { name: 'Cambiar mis respuestas' }).click();
      assert.equal(await panel.getByRole('radio', { name: 'Tranquila', exact: true }).isChecked(), true);
      await page.getByRole('button', { name: 'Registrar cómo estoy', exact: true }).click();
      await page.getByRole('dialog').waitFor();
      await page.keyboard.press('Escape');
      await page.evaluate(key => localStorage.setItem(key, JSON.stringify({ date: '2000-01-01', momentId: 'quiet-pause' })), key);
      await page.reload();
      await panel.getByRole('heading', { name: '¿Cómo estás hoy?', exact: true }).waitFor();
      assert.equal(await panel.getByText('Tu momento de hoy, completo').count(), 0, 'old completions reset');
      if (width === 390) {
        await page.evaluate(key => localStorage.setItem(key, 'invalid-json'), key);
        await page.reload();
        await panel.getByRole('heading', { name: '¿Cómo estás hoy?', exact: true }).waitFor();
        // Storage failure must not block completing a moment.
        await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('Storage unavailable'); }; });
        await panel.getByRole('radio', { name: 'Sensible', exact: true }).check();
        await next.click();
        await panel.getByRole('radio', { name: 'Conectar conmigo', exact: true }).check();
        await submit.click();
        await panel.getByRole('button', { name: 'Empezar mi pausa' }).click();
        await panel.getByRole('button', { name: 'Terminar mi momento' }).click();
        await panel.getByText('Tu momento de hoy, completo').waitFor();
        assert.ok((await panel.textContent()).includes('No hemos podido recordarlo'));
      }
      assert.equal(writes, 0, 'no account or diary mutations');
      assert.equal(aiCalls, 0, 'no AI requests');
      assert.deepEqual(errors, []);
      console.log(`PASS ${width}px: questions, recommendation, alternate, timer, writing, completion, reload, daily reset and diary access`);
      await context.close();
    }
    console.log(`Screenshots: ${output}`);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
