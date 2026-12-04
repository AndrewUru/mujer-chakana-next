/* eslint-disable @typescript-eslint/no-require-imports -- Standalone browser regression test. */
// Recorridos de configuración, guardado, historial y acceso con Google.
// Todas las llamadas a Supabase y a Google se interceptan: no se crea ni se
// modifica ninguna cuenta real. Requiere `next dev` en TEST_BASE_URL (por defecto :3005).
const { chromium } = require('playwright');
const { loadEnvConfig } = require('@next/env');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ts = require('typescript');
const Module = require('node:module');

loadEnvConfig(process.cwd());
const baseURL = process.env.TEST_BASE_URL || 'http://localhost:3005';
const supabaseURL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ref = new URL(supabaseURL).hostname.split('.')[0];
const shots = process.env.TEST_SCREENSHOTS || path.join(os.tmpdir(), 'ginergetica-setup-flows');
fs.mkdirSync(shots, { recursive: true });

Module._extensions['.ts'] = (mod, filename) => mod._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText, filename);
const { experienceAt, defaultPreferences } = require(path.resolve('src/lib/experience.ts'));

const user = { id: '77777777-7777-4777-8777-777777777777', aud: 'authenticated', role: 'authenticated', email: 'flows-test@example.invalid', app_metadata: { provider: 'email' }, user_metadata: {} };
const token = [Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url'), Buffer.from(JSON.stringify({ sub: user.id, exp: 4102444800, role: 'authenticated' })).toString('base64url'), 'fixture'].join('.');
const NOW = new Date('2026-12-04T12:00:00Z');
const days = Array.from({ length: 28 }, (_, i) => ({ id: i + 1, dia_ciclo: i + 1, semana: Math.floor(i / 7) + 1, arquetipo: `Arquetipo ${i + 1}`, descripcion: 'Descripción de prueba.', elemento: ['Agua', 'Tierra', 'Fuego', 'Aire'][Math.floor(i / 7)], imagen_url: null, audio_url: null, ritual_pdf: null, tip_extra: null }));
const basePrefs = (overrides = {}) => ({ ...defaultPreferences(), user_id: user.id, modalidad: 'ambos', inicio_menstrual: null, recorrido_inicio: null, consentimiento_corporal: true, ...overrides });

/**
 * Crea un contexto con una sesión simulada (o sin ella) y un Supabase en memoria.
 * `state.fail` permite forzar fallos puntuales por ruta.
 */
async function open(browser, { width = 1280, timezoneId = 'Europe/Madrid', signedIn = true, preferences = basePrefs(), profile = {}, registros = [], gsi = 'block' } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, timezoneId, reducedMotion: 'reduce', serviceWorkers: 'block' });
  await context.addCookies([{ name: 'cookie_consent', value: 'rejected', url: baseURL }]);
  if (signedIn) await context.addInitScript(({ ref, user, token }) => localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify({ access_token: token, refresh_token: 'fixture', expires_at: 4102444800, expires_in: 3600, token_type: 'bearer', user })), { ref, user, token });
  const state = { preferences, profile: { user_id: user.id, display_name: 'Prueba', email: user.email, fecha_inicio: preferences.inicio_menstrual, avatar_url: null, perfil_completo: true, suscripcion_activa: true, tipo_plan: 'gratuito', ...profile }, registros, rpcCalls: [], inserts: [], idTokenCalls: 0, fail: {}, rpcDelay: 0, missingColumn: false };
  await context.route(`${supabaseURL}/**`, async route => {
    const request = route.request(), url = new URL(request.url()), p = url.pathname, method = request.method();
    const single = request.headers().accept?.includes('vnd.pgrst.object');
    const failure = Object.entries(state.fail).find(([key, count]) => p.includes(key) && count > 0);
    if (failure) { state.fail[failure[0]] -= 1; return route.abort('failed'); }
    const reply = (json, status = 200) => route.fulfill({ status, json });
    if (p.endsWith('/auth/v1/user')) return signedIn || state.idTokenCalls ? reply(user) : reply({ code: 403, error_code: 'session_not_found', msg: 'no session' }, 403);
    if (p.endsWith('/auth/v1/token') && url.searchParams.get('grant_type') === 'id_token') {
      state.idTokenCalls += 1;
      state.idTokenBody = request.postDataJSON();
      return reply({ access_token: token, refresh_token: 'fixture', expires_in: 3600, expires_at: 4102444800, token_type: 'bearer', user: { ...user, app_metadata: { provider: 'google' } } });
    }
    if (p.endsWith('/rpc/guardar_experiencia')) {
      state.rpcCalls.push(request.postDataJSON());
      if (state.rpcDelay) await new Promise(resolve => setTimeout(resolve, state.rpcDelay));
      if (state.rpcFailOnce) { state.rpcFailOnce = false; return route.abort('failed'); }
      const saved = request.postDataJSON();
      state.preferences = { ...saved.p_preferencias, user_id: user.id };
      state.profile = { ...state.profile, perfil_completo: true, display_name: saved.p_nombre, fecha_inicio: saved.p_preferencias.inicio_menstrual };
      return route.fulfill({ status: 204, body: '' });
    }
    if (p.endsWith('/rest/v1/perfiles')) return reply(single ? state.profile : [state.profile]);
    if (p.endsWith('/rest/v1/preferencias_ciclicas')) return reply(single ? state.preferences : [state.preferences]);
    if (p.endsWith('/rest/v1/mujer_chakana')) {
      const eq = url.searchParams.get('dia_ciclo');
      const selected = eq?.startsWith('eq.') ? days.filter(day => day.dia_ciclo === Number(eq.slice(3))) : days;
      return reply(single ? selected[0] ?? null : selected);
    }
    if (p.endsWith('/rest/v1/registros')) {
      if (method === 'POST') {
        const row = request.postDataJSON()[0];
        if (state.missingColumn && 'contexto_ciclo' in row) return reply({ code: 'PGRST204', message: "Could not find the 'contexto_ciclo' column of 'registros' in the schema cache" }, 400);
        state.inserts.push(row);
        return reply(single ? { id: `nuevo-${state.inserts.length}` } : [{ id: `nuevo-${state.inserts.length}` }], 201);
      }
      return reply(url.searchParams.get('fecha') ? [] : state.registros);
    }
    return reply([]);
  });
  // Google Identity Services: bloqueado (alternativa por redirección) o simulado.
  await context.route('https://accounts.google.com/**', route => gsi === 'block' ? route.abort('blockedbyclient') : route.fulfill({ status: 200, contentType: 'application/javascript', body: `
    window.google = { accounts: { id: {
      initialize(options) { window.__gsi = options; },
      renderButton(parent) { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Google simulado'; b.onclick = () => window.__gsi.callback({ credential: 'id-token-simulado' }); parent.appendChild(b); },
    } } };` }));
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(45000);
  await page.clock.setFixedTime(NOW);
  return { context, page, state, errors };
}
const go = (page, route) => page.goto(`${baseURL}${route}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
const overflow = page => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
const pass = message => console.log(`PASS: ${message}`);

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    // 1 · Vista previa al seleccionar y corregir la fecha, antes de guardar.
    {
      const { context, page, state, errors } = await open(browser);
      await go(page, '/setup');
      await page.locator('#setup-tab-ciclo').click();
      const preview = page.locator('#cycle-start-preview');
      await preview.getByText('Sin fecha de inicio, no mostraremos un día corporal').waitFor();
      await page.locator('#cycle-start').fill('2026-12-01');
      await preview.getByText('Hoy sería el día 4 desde ese inicio, y el día 4 de tu recorrido de 28 Lunas.').waitFor();
      await page.getByText('Tienes cambios sin guardar.').waitFor();
      await page.locator('#cycle-start').fill('2026-11-29');
      await preview.getByText('Hoy sería el día 6 desde ese inicio').waitFor();
      await page.locator('#cycle-start').fill('2026-12-09');
      await preview.getByText('Elige hoy o un día anterior').waitFor();
      assert.equal(await page.locator('#cycle-start').getAttribute('aria-invalid'), 'true');
      await page.locator('#cycle-start').fill('2026-11-01');
      await preview.getByText('Hoy sería el día 34 desde ese inicio').waitFor();
      assert.match(await preview.textContent(), /no indica que haya empezado una nueva menstruación/);
      assert.equal(state.rpcCalls.length, 0, 'la vista previa no guarda nada');
      assert.deepEqual(errors, []);
      pass('la vista previa calcula día 4, corrige a día 6, rechaza fechas futuras y distingue el día 34 sin guardar');
      await context.close();
    }

    // 2 · Error de guardado: conserva datos, no muestra éxito, evita duplicados y permite reintentar.
    {
      const { context, page, state, errors } = await open(browser);
      await go(page, '/setup');
      await page.locator('#setup-tab-ciclo').click();
      await page.locator('#cycle-start').fill('2026-11-29');
      state.rpcFailOnce = true;
      state.rpcDelay = 600;
      // Dos clics en el mismo ciclo de eventos, antes de que React deshabilite el botón.
      await page.getByRole('button', { name: 'Guardar y continuar', exact: true }).evaluate(button => { button.click(); button.click(); });
      await page.getByRole('button', { name: 'Guardando…' }).waitFor();
      await page.getByRole('button', { name: 'Reintentar guardado' }).waitFor();
      assert.equal(state.rpcCalls.length, 1, 'un doble clic envía una sola solicitud');
      assert.equal(await page.getByText('Perfil y ciclo guardados').count(), 0, 'sin éxito antes de la confirmación');
      assert.equal(await page.locator('#cycle-start').inputValue(), '2026-11-29', 'los datos introducidos se conservan');
      await page.getByText('Tus cambios no se han guardado todavía.').waitFor();
      state.rpcDelay = 0;
      await page.getByRole('button', { name: 'Reintentar guardado' }).click();
      await page.waitForURL('**/dashboard', { timeout: 120000 });
      assert.equal(state.rpcCalls.length, 2);
      assert.equal(state.rpcCalls[1].p_preferencias.inicio_menstrual, '2026-11-29');
      assert.equal(state.rpcCalls[1].p_preferencias.recorrido_inicio, '2026-11-29');
      await page.getByRole('link', { name: 'Abre tu constelación · Arquetipo 6', exact: true }).waitFor();
      pass('el guardado fallido conserva los datos, no duplica solicitudes y el reintento lleva al día 6');

      // Recarga de setup tras guardar: mismo conteo y sin cambios pendientes.
      await go(page, '/setup');
      await page.getByText('No hay cambios pendientes.').waitFor();
      await page.locator('#setup-tab-ciclo').click();
      await page.locator('#cycle-start-preview').getByText('Hoy sería el día 6 desde ese inicio').waitFor();
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.getByText('No hay cambios pendientes.').waitFor();
      assert.equal(state.rpcCalls.length, 2, 'recargar no guarda ni reinicia');
      assert.deepEqual(errors, []);
      pass('recargar el perfil corregido mantiene el día 6 y no marca cambios');
      await context.close();
    }

    // 3 · Cuenta existente con recorrido antiguo y día corporal > 28.
    {
      const { context, page, errors } = await open(browser, { preferences: basePrefs({ inicio_menstrual: '2026-11-01', recorrido_inicio: '2026-06-15', duracion_ciclo: 28 }) });
      await go(page, '/dashboard');
      await page.getByRole('link', { name: 'Abre tu constelación · Arquetipo 6', exact: true }).waitFor();
      const summary = page.getByRole('region', { name: /conteo corporal/ });
      await summary.getByText('Día 34', { exact: true }).waitFor();
      await summary.getByText('Día 6 · vuelta 2').waitFor();
      await summary.getByText(/Han pasado más de 28 días desde ese inicio\. No suponemos un nuevo ciclo/).waitFor();
      assert.deepEqual(errors, []);
      pass('una cuenta con recorrido antiguo cuenta desde su ciclo; el día corporal 34 no reinicia la menstruación');
      await context.close();
    }

    // 4 · Modalidad exclusivamente lunar.
    {
      const prefs = basePrefs({ modalidad: 'lunar', inicio_menstrual: null, recorrido_inicio: '2026-11-20', consentimiento_corporal: false });
      const lunarDay = experienceAt(prefs, NOW).lunarDay;
      const { context, page, errors } = await open(browser, { preferences: prefs, profile: { fecha_inicio: null } });
      await go(page, '/dashboard');
      const portal = page.getByRole('link', { name: `Abre tu constelación · Arquetipo ${lunarDay}`, exact: true });
      await portal.waitFor();
      await portal.getByText('Presencia lunar de hoy').waitFor();
      assert.equal(await page.getByText('Conteo corporal').count(), 0);
      await page.getByText('Día 15 · vuelta 1').waitFor();
      assert.deepEqual(errors, []);
      pass(`el modo lunar usa la presencia lunar (día ${lunarDay}) y mantiene aparte el recorrido (día 15)`);
      await context.close();
    }

    // 5 · Zona horaria: 21:00 del día 3 en Ciudad de México es ya día 4 en Madrid.
    {
      const { context, page } = await open(browser, { timezoneId: 'America/Mexico_City', preferences: basePrefs({ zona_horaria: 'America/Mexico_City' }) });
      await page.clock.setFixedTime(new Date('2026-12-04T03:00:00Z'));
      await go(page, '/setup');
      await page.locator('#setup-tab-ciclo').click();
      await page.locator('#cycle-start').fill('2026-12-01');
      await page.locator('#cycle-start-preview').getByText('Hoy sería el día 3 desde ese inicio').waitFor();
      assert.equal(await page.locator('#cycle-start').getAttribute('max'), '2026-12-03');
      await page.locator('#cycle-start').fill('2026-11-30');
      await page.locator('#cycle-start-preview').getByText('Hoy sería el día 4 desde ese inicio').waitFor();
      pass('la vista previa y la fecha máxima usan el día local de la zona horaria (cambio de mes incluido)');
      await context.close();
    }

    // 6 · Error al cargar el perfil: no se ofrece guardar un formulario vacío.
    {
      const { context, page, state, errors } = await open(browser);
      state.fail['/rest/v1/perfiles'] = 2; // la página y el formulario consultan el perfil
      await go(page, '/setup');
      await page.getByText('No pudimos cargar tu perfil. Tus datos guardados no han cambiado.').waitFor();
      assert.equal(await page.getByRole('button', { name: 'Guardar y continuar' }).count(), 0);
      await page.getByRole('button', { name: 'Volver a intentarlo' }).click();
      await page.locator('#profile-name').waitFor();
      assert.equal(await page.locator('#profile-name').inputValue(), 'Prueba');
      assert.equal(state.rpcCalls.length, 0);
      assert.deepEqual(errors, []);
      pass('un fallo al cargar el perfil muestra reintento y no permite sobrescribirlo');
      await context.close();
    }

    // 7 · Historial: el contexto guardado no cambia al cambiar la configuración.
    {
      const saved = { id: 'r-guardado', fecha: '2026-12-02', emociones: 'Registro con contexto', energia: 4, creatividad: 3, espiritualidad: 5, contexto_ciclo: { version: 1, modalidad: 'ambos', dia_recorrido: 2, vuelta: 1, dia_corporal: 2, dia_presencia: 2, arquetipo: 'Arquetipo 2', zona_horaria: 'Europe/Madrid' } };
      const legacy = { id: 'r-antiguo', fecha: '2026-11-25', emociones: 'Registro antiguo', energia: 2, creatividad: 2, espiritualidad: 2 };
      // La configuración actual empieza el 20 de noviembre: el registro guardado sigue en su día 2.
      const { context, page, state, errors } = await open(browser, { preferences: basePrefs({ inicio_menstrual: '2026-11-20' }), registros: [saved, legacy] });
      await go(page, '/registros');
      const savedEntry = page.getByRole('article', { name: /Registro del miércoles, 2 de diciembre/ });
      await savedEntry.getByText('Día 2', { exact: true }).waitFor();
      assert.match(await savedEntry.textContent(), /Arquetipo 2/);
      assert.doesNotMatch(await savedEntry.textContent(), /calculado/);
      const legacyEntry = page.getByRole('article', { name: /Registro del miércoles, 25 de noviembre/ });
      await legacyEntry.getByText('Día 6', { exact: true }).waitFor();
      assert.match(await legacyEntry.textContent(), /calculado con tu inicio actual/);
      assert.equal(state.inserts.length, 0, 'ver el historial no modifica registros');
      // Error de carga del diario con reintento.
      state.fail['/rest/v1/registros'] = 1;
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.getByText('Tu diario no se pudo abrir.').waitFor();
      await page.getByRole('button', { name: 'Volver a intentarlo' }).click();
      await page.getByText('Registro con contexto').waitFor();
      assert.deepEqual(errors, []);
      pass('el historial muestra el día guardado, marca lo calculado y se recupera de un error de carga');
      await context.close();
    }

    // 8 · Un registro nuevo guarda su contexto (y sigue guardándose sin la migración).
    for (const missingColumn of [false, true]) {
      const { context, page, state, errors } = await open(browser, { preferences: basePrefs({ inicio_menstrual: '2026-12-01' }) });
      state.missingColumn = missingColumn;
      await go(page, '/dashboard');
      await page.getByRole('button', { name: /Registrar cómo estoy/ }).click();
      await page.locator('#emociones').fill('En calma');
      await page.getByRole('button', { name: 'Guardar en mi Diario' }).click();
      await page.getByText('Huella guardada · Día 4').waitFor();
      assert.equal(state.inserts.length, 1);
      if (missingColumn) assert.equal('contexto_ciclo' in state.inserts[0], false);
      else assert.deepEqual([state.inserts[0].contexto_ciclo.dia_presencia, state.inserts[0].contexto_ciclo.arquetipo, state.inserts[0].fecha], [4, 'Arquetipo 4', '2026-12-04']);
      assert.deepEqual(errors, []);
      pass(missingColumn ? 'sin la columna nueva, el registro se guarda igualmente' : 'un registro nuevo guarda día 4 y su arquetipo');
      await context.close();
    }

    // 9 · Registro con Google (Identity Services simulado) y destino según el perfil.
    for (const [complete, destination] of [[false, '/setup'], [true, '/bienvenida']]) {
      const { context, page, state, errors } = await open(browser, { signedIn: false, gsi: 'mock', profile: { perfil_completo: complete } });
      await go(page, '/auth/register');
      await page.getByRole('button', { name: 'Google simulado' }).click();
      await page.waitForURL(`**${destination}`, { timeout: 120000 });
      assert.equal(state.idTokenCalls, 1);
      assert.equal(state.idTokenBody.provider, 'google');
      assert.equal(state.idTokenBody.id_token, 'id-token-simulado');
      assert.ok(state.idTokenBody.nonce, 'se envía el nonce original');
      assert.deepEqual(errors, []);
      pass(`registro con Google y perfil ${complete ? 'completo' : 'nuevo'} → ${destination}`);
      await context.close();
    }

    // 10 · Alternativa por redirección cuando Google no carga, y retorno al login.
    {
      const { context, page, errors } = await open(browser, { signedIn: false, gsi: 'block' });
      await context.route(`${supabaseURL}/auth/v1/authorize**`, route => route.fulfill({ status: 200, contentType: 'text/html', body: '<p>Google (simulado)</p>' }));
      // El intento de cargar Google sale de un efecto: cuando llega, la página ya está hidratada.
      const gsiRequested = page.waitForRequest(request => request.url().startsWith('https://accounts.google.com/'));
      await go(page, '/auth/register');
      await gsiRequested;
      await page.getByRole('button', { name: 'Continuar con Google' }).click();
      await page.waitForURL(url => url.pathname.endsWith('/auth/v1/authorize'), { timeout: 60000 });
      const authorize = new URL(page.url());
      assert.equal(authorize.searchParams.get('provider'), 'google');
      assert.equal(authorize.searchParams.get('redirect_to'), `${baseURL}/auth/login`);
      assert.deepEqual(errors, []);
      await context.close();
      const back = await open(browser, { profile: { perfil_completo: false } });
      await go(back.page, '/auth/login');
      await back.page.waitForURL('**/setup', { timeout: 120000 });
      await back.context.close();
      pass('sin Google Identity Services se usa la redirección, y el retorno al login envía a setup');
    }

    // 11 · Móvil y escritorio: sin desbordamientos, foco visible y capturas para revisión.
    for (const width of [375, 1280]) {
      const { context, page, errors } = await open(browser, { width, preferences: basePrefs({ inicio_menstrual: '2026-11-01' }), registros: [{ id: 'r', fecha: '2026-12-02', emociones: 'Calma', energia: 3, creatividad: 3, espiritualidad: 3 }] });
      for (const route of ['/setup', '/registros', '/dashboard']) {
        await go(page, route);
        if (route === '/setup') {
          await page.locator('#setup-tab-ciclo').click();
          await page.locator('#cycle-start-preview').waitFor();
          await page.locator('#cycle-start').focus();
          const focus = await page.locator('#cycle-start').evaluate(el => { const s = getComputedStyle(el); return { outline: s.outlineStyle, bg: s.backgroundColor, color: s.color }; });
          assert.equal(focus.outline, 'solid', 'el foco es visible');
          assert.doesNotMatch(focus.bg, /rgba?\(255, 255, 255/, 'el foco no blanquea el campo oscuro');
          const save = await page.getByRole('button', { name: 'Guardar y continuar' }).boundingBox();
          assert.ok(save.height >= 44, 'el botón de guardar tiene un área táctil suficiente');
          await page.screenshot({ path: path.join(shots, `setup-viewport-${width}.png`) });
        }
        if (route === '/registros') await page.getByText('Calma').waitFor();
        if (route === '/dashboard') await page.getByRole('link', { name: /Abre tu constelación/ }).waitFor();
        assert.equal(await overflow(page), false, `${route} no desborda a ${width}px`);
        await page.screenshot({ path: path.join(shots, `${route.slice(1)}-${width}.png`), fullPage: route !== '/dashboard' });
      }
      const reg = await open(browser, { width, signedIn: false });
      const hydrated = reg.page.waitForRequest(request => request.url().startsWith('https://accounts.google.com/'));
      await go(reg.page, '/auth/register');
      await hydrated;
      await reg.page.locator('form').evaluate(form => new Promise(resolve => { const check = () => getComputedStyle(form).opacity === '1' ? resolve() : requestAnimationFrame(check); check(); }));
      assert.equal(await overflow(reg.page), false, `/auth/register no desborda a ${width}px`);
      await reg.page.screenshot({ path: path.join(shots, `register-${width}.png`), fullPage: true });
      await reg.context.close();
      assert.deepEqual(errors, []);
      pass(`setup, diario, dashboard y registro sin desbordamientos a ${width}px`);
      await context.close();
    }
    console.log(`Capturas: ${shots}`);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
