import test from 'node:test';
import assert from 'node:assert/strict';
import { CLAIMS, SOURCES, READ_DATE } from '../docs/js/sources.js';
import { TYPES, ERRAND_DETAIL, HOUSE, SYMPTOMS, URGENT_CLAIMS, urgencyOf } from '../docs/js/content.js';
import { PRESETS } from '../docs/js/plan.js';

test('every claim has wording, a quote and a dated https source', () => {
  assert.match(READ_DATE, /^\d{4}-\d{2}-\d{2}$/);
  for (const [id, c] of Object.entries(CLAIMS)) {
    assert.ok(c.say && c.quote, id);
    const s = SOURCES[c.source];
    assert.ok(s?.url.startsWith('https://') && s.name && s.dated, id);
  }
});

test('every claim id used by the app exists', () => {
  const used = [
    ...Object.values(TYPES).flatMap((t) => t.claims),
    ...Object.values(ERRAND_DETAIL).flatMap((e) => e.claims ?? []),
    ...HOUSE.flatMap((h) => h.claims),
    ...Object.values(URGENT_CLAIMS).flat(),
  ];
  for (const id of used) assert.ok(CLAIMS[id], `unknown claim ${id}`);
});

test('every errand preset explains each kind of cold in it', () => {
  for (const [key, preset] of Object.entries(PRESETS)) {
    for (const type of preset.types) assert.ok(ERRAND_DETAIL[key]?.[type], `${key} ${type}`);
  }
});

test('app wording never calls a time or temperature safe', () => {
  const text = JSON.stringify([CLAIMS, TYPES, ERRAND_DETAIL, HOUSE].map((o) =>
    Object.values(o).map((v) => [v.say, v.idea, v.cold, v.label])));
  assert.doesNotMatch(text, /\bsafe\b|\bsafely\b|risk score|probability/i);
});

test('breathing trouble outranks everything, and swallowing means call the care team', () => {
  assert.equal(urgencyOf(['numb', 'breathing', 'swallowing']), 'emergency');
  assert.equal(urgencyOf(['swallowing']), 'call');
  assert.equal(urgencyOf(['numb']), 'nerve');
  assert.equal(urgencyOf([]), null);
  for (const id of ['chestTight', 'chestPain', 'wheezing', 'swelling', 'dizzy', 'heartbeat']) {
    assert.equal(urgencyOf([id]), 'emergency', id);
  }
  assert.ok(SYMPTOMS.every((s) => ['emergency', 'call', 'nerve'].includes(s.level)));
});
