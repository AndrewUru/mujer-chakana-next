/* eslint-disable @typescript-eslint/no-require-imports -- Standalone domain checks. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const Module = require('node:module');
const file = path.resolve('src/lib/daily-moment.ts');
const mod = new Module(file, module);
mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, file);
const { MOODS, NEEDS, recommendMoments, momentReason, isMomentId } = mod.exports;

test('every answer pair offers two distinct, complete moments within three minutes', () => {
  for (const mood of MOODS) for (const need of NEEDS) {
    const moments = recommendMoments(mood.id, need.id);
    assert.equal(new Set(moments.map(item => item.id)).size, 2);
    assert.equal(moments.some(item => item.kind === 'writing'), true);
    assert.equal(moments.some(item => item.kind === 'practice'), true);
    for (const item of moments) {
      assert.ok(item.seconds >= 60 && item.seconds <= 180);
      assert.equal(item.steps.length, 3);
      assert.ok(item.steps.every(Boolean));
      if (item.kind === 'writing') assert.ok(item.prompt);
      assert.equal(isMomentId(item.id), true);
    }
    assert.ok(momentReason(mood.id, need.id).includes(mood.description));
    assert.ok(momentReason(mood.id, need.id).includes(need.description));
  }
});

test('stated need controls the proposals; low energy shortens the clarity practice', () => {
  for (const mood of MOODS) for (const need of NEEDS) {
    assert.deepEqual(recommendMoments(mood.id, need.id).map(item => item.id).sort(), recommendMoments('calm', need.id).map(item => item.id).sort());
  }
  assert.equal(recommendMoments('low', 'pause')[0].id, 'quiet-pause');
  assert.equal(recommendMoments('low', 'clarity')[0].seconds, 60);
  assert.equal(recommendMoments('restless', 'clarity')[0].seconds, 60);
  assert.equal(recommendMoments('calm', 'clarity')[0].kind, 'writing');
  for (const value of [null, {}, 3, 'unknown', '__proto__']) assert.equal(isMomentId(value), false);
});
