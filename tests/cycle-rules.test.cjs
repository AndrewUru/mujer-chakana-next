/* eslint-disable @typescript-eslint/no-require-imports -- Standalone Node test harness. */
// Reglas de fechas, vista previa, historial y destino tras el acceso.
// Sin red ni cuentas: los servicios externos se sustituyen por objetos simulados.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const Module = require('node:module');

// Permite require('./experience') entre módulos .ts del proyecto.
Module._extensions['.ts'] = (mod, filename) => {
  const output = ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } }).outputText;
  mod._compile(output, filename);
};
const load = file => require(path.resolve(file));
const exp = load('src/lib/experience.ts');
const { cicloEnFecha } = load('src/lib/cicloUtils.ts');
const ctx = load('src/lib/registroContexto.ts');
const auth = load('src/lib/authFlow.ts');
const { defaultPreferences, experienceAt, previewCycleStart, previewJourneyStart, getJourneyStart, addDays, daysBetween } = exp;

const at = iso => new Date(iso);
const DEC4 = at('2026-12-04T12:00:00Z');
const prefs = (overrides = {}) => ({ ...defaultPreferences(), consentimiento_corporal: true, ...overrides });
/** Lo que guarda SetupPerfil: recorrido_inicio = inicio del recorrido o hoy. */
const saveRoundTrip = p => ({ ...p, recorrido_inicio: getJourneyStart(p) || experienceAt(p, DEC4).today });

test('inicio el día 1 y consulta el día 4: la vista previa coincide con el dashboard', () => {
  for (const modalidad of ['menstrual', 'ambos']) {
    const p = prefs({ modalidad, inicio_menstrual: '2026-12-01', recorrido_inicio: null });
    const preview = previewCycleStart(p, '2026-12-01', DEC4);
    assert.equal(preview.status, 'ok');
    assert.equal(preview.bodyDay, 4);
    assert.equal(preview.journeyDay, 4);
    const saved = saveRoundTrip(p);
    assert.equal(saved.recorrido_inicio, '2026-12-01');
    assert.equal(experienceAt(saved, DEC4).activeDay, 4);
    assert.equal(experienceAt(saved, DEC4).body.day, 4);
  }
});

test('corregir la fecha y recargar conserva el nuevo conteo sin volver al día 1', () => {
  let stored = saveRoundTrip(prefs({ modalidad: 'ambos', inicio_menstrual: '2026-12-01' }));
  assert.equal(experienceAt(stored, DEC4).activeDay, 4);
  // Corrección: el ciclo empezó en realidad el 29 de noviembre.
  assert.equal(previewCycleStart(stored, '2026-11-29', DEC4).bodyDay, 6);
  stored = saveRoundTrip({ ...stored, inicio_menstrual: '2026-11-29' });
  // Recarga: lo que vuelve de la base de datos se mezcla con los valores por defecto.
  const reloaded = { ...defaultPreferences('2026-11-29'), ...JSON.parse(JSON.stringify(stored)) };
  assert.equal(experienceAt(reloaded, DEC4).activeDay, 6);
  // Guardar otra vez sin cambios tampoco reinicia nada.
  assert.equal(experienceAt(saveRoundTrip(reloaded), DEC4).activeDay, 6);
  assert.equal(experienceAt(reloaded, at('2026-12-05T12:00:00Z')).activeDay, 7);
});

test('cuenta existente con una fecha antigua del recorrido usa el inicio de su ciclo', () => {
  // Migración original: recorrido_inicio quedó congelado en una fecha antigua.
  const legacy = { ...defaultPreferences('2026-12-01'), recorrido_inicio: '2026-06-15', consentimiento_corporal: true };
  assert.equal(experienceAt(legacy, DEC4).activeDay, 4);
  // Sin fecha corporal, se respeta su recorrido antiguo y sus vueltas.
  const noBody = { ...legacy, inicio_menstrual: null };
  const journey = experienceAt(noBody, DEC4).journey;
  assert.equal(daysBetween('2026-06-15', '2026-12-04'), 172);
  assert.deepEqual([journey.day, journey.round], [172 % 28 + 1, Math.floor(172 / 28) + 1]);
});

test('zona horaria y cambios de mes, año y horario de verano cuentan días de calendario', () => {
  // 00:30 UTC del día 4 todavía es el día 3 en Ciudad de México.
  const mx = prefs({ modalidad: 'ambos', inicio_menstrual: '2026-12-01', zona_horaria: 'America/Mexico_City' });
  assert.equal(experienceAt(mx, at('2026-12-04T00:30:00Z')).activeDay, 3);
  assert.equal(experienceAt({ ...mx, zona_horaria: 'Europe/Madrid' }, at('2026-12-04T00:30:00Z')).activeDay, 4);
  // 23:30 del 31 de diciembre en Madrid ya es 1 de enero en Tokio.
  const tokyo = prefs({ modalidad: 'ambos', inicio_menstrual: '2026-12-31', zona_horaria: 'Asia/Tokyo' });
  assert.equal(experienceAt(tokyo, at('2026-12-31T22:30:00Z')).activeDay, 2);
  assert.equal(previewCycleStart(tokyo, '2027-01-01', at('2026-12-31T22:30:00Z')).status, 'ok');
  assert.equal(previewCycleStart({ ...tokyo, zona_horaria: 'Europe/Madrid' }, '2027-01-01', at('2026-12-31T22:30:00Z')).status, 'future');
  for (const [start, date, day] of [['2026-11-30', '2026-12-01', 2], ['2026-12-30', '2027-01-02', 4], ['2026-03-28', '2026-03-30', 3], ['2026-10-24', '2026-10-26', 3], ['2024-02-28', '2024-03-01', 3]]) {
    assert.equal(cicloEnFecha(start, date).dia, day, `${start} → ${date}`);
  }
  assert.equal(addDays('2026-03-28', 2), '2026-03-30');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});

test('faltan datos o la fecha es inválida o futura: ningún día 1 ficticio', () => {
  const p = prefs({ modalidad: 'ambos', inicio_menstrual: null, recorrido_inicio: null });
  assert.equal(experienceAt(p, DEC4).activeDay, null);
  assert.equal(experienceAt(p, DEC4).activeSource, null);
  assert.equal(previewCycleStart(p, null, DEC4).status, 'empty');
  assert.equal(previewCycleStart(p, '2026-02-30', DEC4).status, 'invalid');
  assert.equal(previewCycleStart(p, '2026-12-05', DEC4).status, 'future');
  assert.equal(previewJourneyStart('2026-12-05', 'Europe/Madrid', DEC4).status, 'future');
  assert.equal(cicloEnFecha(null, '2026-12-04'), null);
  assert.equal(cicloEnFecha('2026-12-05', '2026-12-04'), null);
  assert.equal(cicloEnFecha('no-es-fecha', '2026-12-04'), null);
});

test('día corporal superior a 28 no supone una nueva menstruación', () => {
  const p = prefs({ modalidad: 'ambos', inicio_menstrual: '2026-11-01', duracion_ciclo: 28 });
  const current = experienceAt(p, DEC4);
  assert.equal(current.body.day, 34);
  assert.equal(current.body.beyondSymbolic, true);
  assert.equal(current.body.realm, null); // ninguna fase deducida de la fecha
  assert.equal(current.journey.day, 6);
  assert.equal(current.journey.round, 2);
  const preview = previewCycleStart(p, '2026-11-01', DEC4);
  assert.equal(preview.bodyDay, 34);
  assert.match(preview.message, /no indica que haya empezado una nueva menstruación/);
  assert.equal(experienceAt({ ...p, inicio_menstrual: '2026-11-07' }, DEC4).body.beyondSymbolic, false);
});

test('la modalidad exclusivamente lunar conserva su cálculo lunar', () => {
  const p = prefs({ modalidad: 'lunar', inicio_menstrual: '2026-12-01', recorrido_inicio: '2026-11-20' });
  const current = experienceAt(p, DEC4);
  assert.equal(current.activeSource, 'lunar');
  assert.equal(current.activeDay, current.lunarDay);
  assert.equal(current.body.day, null);
  assert.equal(current.journeyStart, '2026-11-20'); // la fecha corporal se ignora
  assert.equal(previewJourneyStart('2026-11-20', 'Europe/Madrid', DEC4).message, 'Hoy sería el día 15 de tu recorrido de 28 Lunas (vuelta 1).');
  // El día lunar depende solo del instante, no de ninguna fecha de la persona.
  assert.equal(experienceAt({ ...p, recorrido_inicio: '2026-01-01' }, DEC4).activeDay, current.activeDay);
});

test('el historial guarda su contexto y no se reinterpreta al cambiar la configuración', () => {
  const p = prefs({ modalidad: 'ambos', inicio_menstrual: '2026-12-01' });
  const contexto = ctx.crearContexto(p, 'La Visionaria', DEC4);
  assert.deepEqual([contexto.dia_presencia, contexto.dia_recorrido, contexto.vuelta, contexto.dia_corporal, contexto.arquetipo], [4, 4, 1, 4, 'La Visionaria']);
  const saved = { fecha: '2026-12-04', contexto_ciclo: JSON.parse(JSON.stringify(contexto)) };
  for (const inicio of ['2026-12-01', '2026-11-20', null]) {
    const visible = ctx.contextoVisible(saved, inicio);
    assert.equal(visible.origen, 'guardado');
    assert.equal(visible.dia, 4);
    assert.equal(visible.arquetipo, 'La Visionaria');
  }
  // Un registro anterior sin contexto se calcula y se marca como calculado.
  const legacy = { fecha: '2026-12-04' };
  assert.deepEqual([ctx.contextoVisible(legacy, '2026-12-01').origen, ctx.contextoVisible(legacy, '2026-12-01').dia], ['calculado', 4]);
  assert.equal(ctx.contextoVisible(legacy, '2026-11-20').dia, 15);
  assert.equal(ctx.contextoVisible(legacy, null), null);
  assert.equal(ctx.contextoVisible({ fecha: '2026-12-04', contexto_ciclo: { version: 9 } }, null), null);
  assert.equal(ctx.faseDeRegistro(saved, '2026-11-20').fase, 'Agua');
  assert.equal(ctx.faseDeRegistro(legacy, '2026-11-20').origen, 'calculado');
  // Modo lunar: se guarda la presencia lunar del día.
  const lunar = ctx.crearContexto(prefs({ modalidad: 'lunar', recorrido_inicio: '2026-12-01' }), null, DEC4);
  assert.equal(lunar.dia_corporal, null);
  assert.match(ctx.contextoVisible({ fecha: '2026-12-04', contexto_ciclo: lunar }, null).etiqueta, /^Presencia lunar · día \d+$/);
});

/** Cliente de Supabase simulado: registra las llamadas y responde lo indicado. */
function fakeClient({ user = { id: 'u1' }, userError = null, perfiles = [{ perfil_completo: true }], perfilesError = null, idToken = { user: { id: 'u1' } }, idTokenError = null, insertResults = [] } = {}) {
  const calls = { inserts: [], idToken: [], oauth: [] };
  return {
    calls,
    auth: {
      getUser: async () => ({ data: { user }, error: userError }),
      signInWithIdToken: async args => { calls.idToken.push(args); return { data: idToken, error: idTokenError }; },
      signInWithOAuth: async args => { calls.oauth.push(args); return { data: {}, error: null }; },
    },
    from: table => ({
      select: () => ({ eq: async () => ({ data: table === 'perfiles' ? perfiles : [], error: perfilesError }) }),
      insert: rows => { calls.inserts.push(rows[0]); const result = insertResults.shift() ?? { data: { id: 'r1' }, error: null }; return { select: () => ({ single: async () => result }) }; },
    }),
  };
}

test('el guardado de registros reintenta sin contexto solo si falta la columna', async () => {
  const row = { fecha: '2026-12-04', emociones: 'Calma', energia: 3, creatividad: 3, espiritualidad: 3, notas: '', user_id: 'u1' };
  const contexto = ctx.crearContexto(prefs({ modalidad: 'ambos', inicio_menstrual: '2026-12-01' }), 'La Visionaria', DEC4);
  const migrated = fakeClient();
  const ok = await ctx.insertarRegistro(migrated, row, contexto);
  assert.equal(ok.contextoGuardado, true);
  assert.deepEqual(migrated.calls.inserts[0].contexto_ciclo, contexto);
  const pending = fakeClient({ insertResults: [{ data: null, error: { code: 'PGRST204', message: "Could not find the 'contexto_ciclo' column of 'registros'" } }] });
  const fallback = await ctx.insertarRegistro(pending, row, contexto);
  assert.equal(fallback.error, null);
  assert.equal(fallback.contextoGuardado, false);
  assert.equal(pending.calls.inserts.length, 2);
  assert.equal('contexto_ciclo' in pending.calls.inserts[1], false);
  // Otros errores no se ocultan con un segundo intento silencioso.
  const offline = fakeClient({ insertResults: [{ data: null, error: { code: '', message: 'TypeError: Failed to fetch' } }] });
  const failed = await ctx.insertarRegistro(offline, row, contexto);
  assert.ok(failed.error);
  assert.equal(offline.calls.inserts.length, 1);
});

test('registro con Google envía a setup o bienvenida según el perfil', async () => {
  const fresh = fakeClient({ perfiles: [{ perfil_completo: false }] });
  assert.deepEqual(await auth.signInWithGoogleToken(fresh, 'id-token', 'raw-nonce'), { ok: true, path: '/setup' });
  assert.deepEqual(fresh.calls.idToken[0], { provider: 'google', token: 'id-token', nonce: 'raw-nonce' });
  assert.deepEqual(await auth.signInWithGoogleToken(fakeClient(), 't', 'n'), { ok: true, path: '/bienvenida' });
  assert.deepEqual(await auth.signInWithGoogleToken(fakeClient({ idTokenError: { message: 'bad nonce' } }), 't', 'n'), { ok: false, reason: 'google' });
  assert.deepEqual(await auth.signInWithGoogleToken(fakeClient({ perfiles: [] }), 't', 'n'), { ok: false, reason: 'sin-perfil' });
  assert.deepEqual(await auth.signInWithGoogleToken(fakeClient({ perfilesError: { message: 'offline' } }), 't', 'n'), { ok: false, reason: 'error' });
  // Retorno de la redirección: sin sesión no se muestra ningún error.
  assert.deepEqual(await auth.profileDestination(fakeClient({ user: null, userError: { name: 'AuthSessionMissingError' } })), { ok: false, reason: 'sin-sesion' });
  assert.deepEqual(await auth.profileDestination(fakeClient({ user: null, userError: { name: 'AuthRetryableFetchError' } })), { ok: false, reason: 'error' });
  const redirect = fakeClient();
  assert.equal(await auth.startGoogleRedirect(redirect, 'https://example.invalid'), true);
  assert.deepEqual(redirect.calls.oauth[0], { provider: 'google', options: { redirectTo: 'https://example.invalid/auth/login', queryParams: { prompt: 'select_account' } } });
});

// El acceso solo puede devolver a destinos de la app, sin arrastrar tokens.
test('destinos de entrada, enlaces públicos y rutas privadas', () => {
  const { requiresAccount, returnPath, loginHref } = load("src/lib/accessRoutes.ts");
  for (const path of ["/", "/aprende", "/manual", "/recursos", "/suscripcion", "/auth/login", "/auth/recuperar", "/admin-extra"]) {
    assert.equal(requiresAccount(path), false, path);
  }
  for (const path of ["/dashboard", "/moonboard", "/ciclo", "/registros", "/bienvenida", "/mi-camino", "/setup", "/suscripcion/gestionar", "/admin/tienda"]) {
    assert.equal(requiresAccount(path), true, path);
  }
  assert.equal(loginHref("/dashboard#journey-registro"), "/auth/login?next=%2Fdashboard%23journey-registro");
  assert.equal(returnPath("/ciclo?dia=28&token=omitido"), "/ciclo?dia=28");
  assert.equal(returnPath("/ciclo?dia=29"), "/ciclo");
  assert.equal(returnPath("/moonboard#access_token=omitido"), "/moonboard");
  for (const value of [null, "/", "//example.invalid", "https://example.invalid", "/auth/login", "/dashboard/../auth/login", "/\\example.invalid"]) {
    assert.equal(returnPath(value), null, value);
  }
});

test("si falla la red después de renovar, se conserva la sesión para reintentar", async () => {
  let checks = 0;
  let closed = false;
  const network = { __isAuthError: true, name: "AuthRetryableFetchError" };
  const result = await auth.getVerifiedUser({ auth: {
    getUser: async () => ({ data: { user: null }, error: ++checks === 1 ? { name: "AuthApiError" } : network }),
    refreshSession: async () => ({ error: null }),
    signOut: async () => { closed = true; },
  } });
  assert.equal(result.error, network);
  assert.equal(closed, false);
});
