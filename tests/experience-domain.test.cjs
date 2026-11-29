/* eslint-disable @typescript-eslint/no-require-imports -- Standalone Node test harness. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const Module = require('node:module');
function load(file) {
  const filename = path.resolve(file), mod = new Module(filename, module); mod.paths = module.paths;
  mod._compile(ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,filename);
  return mod.exports;
}
const { journeyAt, bodyAt, experienceAt, defaultPreferences, REALMS, LIFE_PATHS, lunarRealm, lunarPresenceDay, localDate, resourceMatchesRealm, dateOrdinal } = load('src/lib/experience.ts');
test('journey counts calendar days across DST, leap days and rollovers', () => {
  assert.equal(journeyAt('2026-03-28','2026-03-30').day,3);
  assert.equal(journeyAt('2024-02-28','2024-03-01').day,3);
  assert.equal(journeyAt('2026-01-01','2026-01-29').round,2);
  assert.equal(journeyAt('2026-01-01','2026-01-29').day,1);
  assert.equal(journeyAt('2026-12-01','2026-11-29'),null);
  assert.equal(dateOrdinal('2026-02-30'),null);
});
test('local date uses the chosen timezone without changing the astronomical instant', () => {
  const now = new Date('2026-11-29T00:30:00Z');
  assert.equal(localDate(now,'Europe/Madrid'),'2026-11-29');
  assert.equal(localDate(now,'America/Mexico_City'),'2026-11-28');
  const a=experienceAt({...defaultPreferences('2026-11-01'),zona_horaria:'Europe/Madrid'},now);
  const b=experienceAt({...defaultPreferences('2026-11-01'),zona_horaria:'America/Mexico_City'},now);
  assert.equal(a.lunar.phase,b.lunar.phase);
  assert.notEqual(a.journey.day,b.journey.day);
});
test('changing period or mode never resets the independent journey', () => {
  const base = {...defaultPreferences('2026-11-01'),recorrido_inicio:'2026-11-05'};
  const now = new Date('2026-11-29T12:00:00Z');
  for (const modalidad of ['lunar','menstrual','ambos']) {
    assert.deepEqual(experienceAt({...base, modalidad, inicio_menstrual:'2026-11-27'},now).journey,experienceAt(base,now).journey);
  }
});
test('no body phase is invented from missing dates, irregular cycles or elapsed periods', () => {
  const prefs = {...defaultPreferences('2026-11-01'),duracion_ciclo:30};
  for (const input of [prefs,{...prefs,ciclo_irregular:true},{...prefs,inicio_menstrual:null},{...prefs,duracion_ciclo:null}]) assert.equal(bodyAt(input,'2026-12-20').realm,null);
  assert.equal(bodyAt(prefs,'2026-11-20').realm,null,'calendar cannot establish ovulation');
  assert.equal(bodyAt({...prefs,modalidad:'lunar',fase_declarada:'Fuego',fase_declarada_fecha:'2026-11-29'},'2026-11-29').realm,null);
  assert.equal(bodyAt({...prefs,fase_declarada:'Fuego',fase_declarada_fecha:'2026-11-28'},'2026-11-29').realm,null,'declaration expires after its date');
});
test('all 16 inner/outer combinations retain their independence', () => {
  const now = new Date('2026-11-01T12:00:00Z');
  const dates = {};
  for(let d=0;d<32;d++) { const date = new Date(now.getTime()+d*86400000); const e=experienceAt(defaultPreferences(),date); dates[e.moonRealm]=date; }
  assert.equal(Object.keys(dates).length,4);
  for(const inner of REALMS) for(const outer of REALMS) {
    const date=dates[outer],prefs={...defaultPreferences('2026-10-01'),fase_declarada:inner,fase_declarada_fecha:localDate(date,'Europe/Madrid')};
    const e=experienceAt(prefs,date); assert.equal(e.body.realm,inner); assert.equal(e.moonRealm,outer); assert.equal(e.recommendedRealm,inner);
  }
});
test('lunar mode works without menstrual data, with a bounded symbolic presence', () => {
  for(let day=1;day<=31;day++) {
    const e=experienceAt(defaultPreferences(),new Date(`2026-10-${String(day).padStart(2,'0')}T12:00:00Z`));
    assert.ok(e.activeDay>=1&&e.activeDay<=28); assert.equal(e.journey,null); assert.equal(e.body.source,'desactivado');
    assert.equal(REALMS[Math.floor((e.activeDay-1)/7)],e.moonRealm);
  }
  assert.equal(lunarRealm(0.99),'Aire'); assert.equal(lunarRealm(0),'Agua'); assert.equal(lunarRealm(.5),'Fuego');
  assert.equal(lunarPresenceDay(0),1); assert.equal(lunarPresenceDay(1),1); assert.equal(lunarPresenceDay(.9999),28);
});
test('original seven paths have stable unique identifiers; resources use explicit taxonomy first', () => {
  assert.equal(LIFE_PATHS.length,7); assert.equal(new Set(LIFE_PATHS.map(p=>p.id)).size,7);
  assert.equal(resourceMatchesRealm({titulo:'Reino Agua'},'Agua'),true);
  assert.equal(resourceMatchesRealm({titulo:'Agua',reinos:['Tierra']},'Agua'),false);
  assert.equal(resourceMatchesRealm({titulo:'Práctica',elemento:'Cielo'},'Aire'),true);
  assert.equal(resourceMatchesRealm({titulo:'Aguamarina'},'Agua'),false);
});
