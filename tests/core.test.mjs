import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays, daysBetween, localParts, epochForLocal, treatmentDay, inColdWindow, firstDateAfterWindow,
  parseForecast, indexHours, findMildest, errandWeather, formatTemp, temperatureColor, contrastRatio,
  sampleForecast, isValidDate, HOUR,
} from '../docs/js/core.js';
import { exampleState, mildestFor, milderWeek, makeErrand } from '../docs/js/plan.js';

const TZ = 'America/Chicago';
const plan = { infusionDate: '2026-12-20', cycleDays: 14, windowDays: 5 };

test('calendar arithmetic crosses months, years and leap days', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(daysBetween('2026-12-20', '2027-01-03'), 14);
  assert.equal(isValidDate('2027-02-29'), false);
  assert.equal(isValidDate('2027-01-05'), true);
});

test('one change picks the largest gain with every other slot held fixed', () => {
  const { hours, at, options, errand } = oneDay;
  // The first move of the full plan frees noon. A single move cannot use it.
  const errands = [errand('a', 'dog', 12), errand('b', 'gas', 8, { to: 13 }),
    errand('c', 'mail', 18), errand('d', 'mail', 14, { handedOff: true })];
  const single = milderWeek(errands, hours, { ...options, onlyOne: true });
  assert.deepEqual(single.moves, [{ id: 'c', from: at(18), to: at(13), before: -12, after: 2 }]);
  assert.deepEqual(single.stay.sort(), ['a', 'b']);
  assert.deepEqual(errands.map(e => e.start), [at(12), at(8), at(18), at(14)]);
  assert.deepEqual(milderWeek(errands, [], { ...options, onlyOne: true }).moves, []);
});

test('a single move never relies on a previous move freeing an hour', () => {
  const { hours, at, options, errand } = oneDay;
  const errands = [errand('a', 'dog', 11, { from: 11, to: 15 }),
    errand('b', 'mail', 12, { from: 11, to: 13 })];
  const single = milderWeek(errands, hours, { ...options, onlyOne: true });
  assert.equal(single.moves.length, 1);
  assert.equal(single.moves[0].to, at(13));
  assert.equal(single.moves[0].id, 'a');
});

test('day 0 is infusion day and later infusions are marked expected', () => {
  assert.equal(treatmentDay('2026-12-19', plan), null);
  assert.deepEqual(treatmentDay('2026-12-20', plan), { day: 0, infusion: '2026-12-20', expected: false });
  assert.deepEqual(treatmentDay('2027-01-04', plan), { day: 1, infusion: '2027-01-03', expected: true });
});

test('window covers infusion day and the set number of days after it', () => {
  assert.equal(inColdWindow('2026-12-20', plan), true);
  assert.equal(inColdWindow('2026-12-25', plan), true);
  assert.equal(inColdWindow('2026-12-26', plan), false);
  assert.equal(inColdWindow('2027-01-03', plan), true);
  assert.equal(firstDateAfterWindow('2026-12-21', plan), '2026-12-26');
});

test('a window as long as the cycle has no day after it', () => {
  assert.equal(firstDateAfterWindow('2026-12-21', { ...plan, windowDays: 14 }), null);
});

test('spring forward: the day has 23 hours and 2 AM does not exist', () => {
  assert.equal(epochForLocal('2027-03-14', 2, TZ), null);
  assert.equal(epochForLocal('2027-03-15', 0, TZ) - epochForLocal('2027-03-14', 0, TZ), 23 * HOUR);
  assert.equal(treatmentDay('2027-03-15', { ...plan, infusionDate: '2027-03-13' }).day, 2);
});

test('fall back: the day has 25 hours and the repeated hour keeps the first', () => {
  const start = epochForLocal('2027-11-07', 0, TZ);
  assert.equal(epochForLocal('2027-11-08', 0, TZ) - start, 25 * HOUR);
  const hours = Array.from({ length: 25 }, (_, i) => ({ t: start + i * HOUR, feels: i }));
  const map = indexHours(hours, TZ);
  assert.equal(map.size, 24);
  assert.equal(map.get('2027-11-07|1').feels, 1);
  assert.equal(map.get('2027-11-07|2').feels, 3);
});

test('a block can run across the clock change as real consecutive hours', () => {
  const start = epochForLocal('2027-03-14', 0, TZ);
  const hours = Array.from({ length: 23 }, (_, i) => ({ t: start + i * HOUR, feels: i === 1 || i === 2 ? 10 : 0 }));
  const best = findMildest(hours, {
    tz: TZ, duration: 2, fromHour: 0, toHour: 24, firstDate: '2027-03-14', lastDate: '2027-03-14', now: 0,
  });
  assert.equal(localParts(best.start, TZ).hour, 1);
  assert.equal(localParts(best.start + HOUR, TZ).hour, 3);
});

// An independent, deliberately naive version of the search: list every block, then sort.
function bruteForce(hours, o) {
  const candidates = [];
  for (const first of hours) {
    const block = [];
    for (let k = 0; k < o.duration; k++) block.push(hours.find((h) => h.t === first.t + k * HOUR));
    if (first.t < o.now || block.some((h) => !h || h.feels === null)) continue;
    const parts = block.map((h) => localParts(h.t, o.tz));
    const date = parts[0].date;
    if (date < o.firstDate || date > o.lastDate || !(o.allowDate?.(date) ?? true)) continue;
    if (parts.some((p) => p.date !== date || p.hour < o.fromHour || p.hour >= o.toHour)) continue;
    const values = block.map((h) => h.feels);
    candidates.push({ start: first.t, min: Math.min(...values), mean: values.reduce((a, b) => a + b) / values.length });
  }
  candidates.sort((a, b) => b.min - a.min || b.mean - a.mean || a.start - b.start);
  return candidates[0] ?? null;
}

function random(seed) {
  return () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
}

test('mildest-hour search matches brute force on 400 random forecasts', () => {
  const rand = random(7);
  const anchors = ['2026-12-20', '2027-03-12', '2027-11-05'];
  let found = 0;
  let empty = 0;
  for (let n = 0; n < 400; n++) {
    const base = anchors[n % anchors.length];
    const origin = epochForLocal(base, 0, TZ);
    const hours = [];
    for (let i = 0; i < 96; i++) {
      if (rand() < 0.04) continue; // gap in the data
      // Few distinct values, so that ties happen often.
      hours.push({ t: origin + i * HOUR, feels: rand() < 0.05 ? null : Math.floor(rand() * 6) - 3 });
    }
    const fromHour = Math.floor(rand() * 18);
    const options = {
      tz: TZ, duration: 1 + Math.floor(rand() * 3), fromHour,
      toHour: fromHour + 1 + Math.floor(rand() * (24 - fromHour)),
      firstDate: addDays(base, Math.floor(rand() * 2)), lastDate: addDays(base, 1 + Math.floor(rand() * 3)),
      now: origin + Math.floor(rand() * 48) * HOUR,
    };
    if (n % 2) options.allowDate = (date) => Number(date.slice(-2)) % 2 === 0;
    const expected = bruteForce(hours, options);
    assert.deepEqual(findMildest(hours, options), expected, `case ${n}`);
    if (expected) found++; else empty++;
  }
  assert.ok(found > 100 && empty > 10, `both outcomes covered: ${found} found, ${empty} empty`);
});

test('parseForecast keeps missing values as null and rejects other shapes', () => {
  const data = parseForecast({ timezone: TZ, hourly: { time: [0, 3600], apparent_temperature: [null, -2], temperature_2m: [1, 2] } });
  assert.deepEqual(data.hours, [{ t: 0, feels: null, air: 1 }, { t: 3600, feels: -2, air: 2 }]);
  assert.throws(() => parseForecast({ error: true }));
});

test('errand weather needs every hour of the errand', () => {
  const map = new Map([[0, { feels: -4 }], [HOUR, { feels: -2 }]]);
  assert.deepEqual(errandWeather(map, 0, 2), { min: -4, mean: -3 });
  assert.equal(errandWeather(map, HOUR, 2), null);
});

test('temperatures show in both units without "-0"', () => {
  assert.equal(formatTemp(-10, 'F'), '14°');
  assert.equal(formatTemp(-0.2, 'C'), '0°');
  assert.equal(formatTemp(null, 'F'), '');
});

test('ink text stays readable on every chart colour', () => {
  const ink = [18, 33, 46];
  for (let c = -40; c <= 45; c += 0.5) assert.ok(contrastRatio(ink, temperatureColor(c)) >= 4.5, `${c} C`);
});

test('sample forecast covers the days asked for', () => {
  const { hours } = sampleForecast(TZ, '2026-12-22', 8);
  assert.equal(hours.length, 192);
  assert.equal(localParts(hours[0].t, TZ).date, '2026-12-22');
});

test('the example and its helper stay inside the rules', () => {
  const state = exampleState('2026-12-22');
  assert.equal(state.errands.length, 5);
  const { hours } = sampleForecast(TZ, '2026-12-22', 8);
  const days = Array.from({ length: 7 }, (_, i) => addDays('2026-12-22', i));
  const now = epochForLocal('2026-12-22', 10, TZ) + 60;
  const dog = state.errands[0];
  const options = { tz: TZ, days, now, plan: state };

  const sameDay = mildestFor(dog, hours, { ...options, scope: 'day' }).best;
  assert.equal(localParts(sameDay.start, TZ).date, '2026-12-22');
  assert.ok(sameDay.start >= epochForLocal('2026-12-22', 11, TZ), 'never an hour that already started');

  const after = mildestFor(dog, hours, { ...options, scope: 'after' }).best;
  assert.equal(inColdWindow(localParts(after.start, TZ).date, state), false);
});

test('"after the window" is empty when the window outlasts the days shown', () => {
  const { hours } = sampleForecast(TZ, '2026-12-22', 8);
  const days = Array.from({ length: 7 }, (_, i) => addDays('2026-12-22', i));
  const errand = makeErrand('a', 'dog', '2026-12-22', 12, TZ);
  const long = { infusionDate: '2026-12-22', cycleDays: 14, windowDays: 10 };
  assert.equal(mildestFor(errand, hours, { tz: TZ, days, now: 0, plan: long, scope: 'after' }).best, null);
});

test('"any day" never moves an errand into the cold window without saying so', () => {
  // Day 2 (in the window) is far milder than every day outside it.
  const origin = epochForLocal('2026-12-22', 0, TZ);
  const hours = Array.from({ length: 168 }, (_, i) => ({ t: origin + i * HOUR, feels: i >= 24 && i < 48 ? 12 : -3 }));
  const days = Array.from({ length: 7 }, (_, i) => addDays('2026-12-22', i));
  const state = { infusionDate: '2026-12-21', cycleDays: 14, windowDays: 5 };
  const gas = makeErrand('g', 'gas', '2026-12-28', 9, TZ);
  const found = mildestFor(gas, hours, { tz: TZ, days, now: 0, plan: state, scope: 'any' });
  assert.equal(inColdWindow(localParts(found.best.start, TZ).date, state), false);
  assert.equal(localParts(found.coldOption.start, TZ).date, '2026-12-23');
});

// One day where each hour's temperature is easy to see: 1 PM is mildest, then 2 PM, then noon.
const oneDay = (() => {
  const day = '2026-12-22';
  const feels = { 11: -4, 12: -2, 13: 2, 14: 0, 15: -4 };
  const hours = Array.from({ length: 48 }, (_, i) => ({ t: epochForLocal(day, 0, TZ) + i * HOUR, feels: feels[i] ?? -12 }));
  const at = (hour) => epochForLocal(day, hour, TZ);
  const options = { tz: TZ, days: [day, addDays(day, 1)], now: at(6) };
  const errand = (id, preset, hour, more = {}) => ({ ...makeErrand(id, preset, day, hour, TZ), ...more });
  return { hours, at, options, errand };
})();

test('milder week: errands on one day never share an hour', () => {
  const { hours, at, options, errand } = oneDay;
  const errands = [errand('a', 'dog', 8), errand('b', 'gas', 9), errand('c', 'mail', 18)];
  const { moves } = milderWeek(errands, hours, options);
  assert.deepEqual(moves.map((m) => m.to), [at(12), at(13), at(14)]);
  assert.equal(new Set(moves.map((m) => m.id)).size, 3);
  assert.ok(moves.every((m) => m.after > m.before));
  assert.deepEqual(errands.map((e) => e.start), [at(8), at(9), at(18)], 'the errands themselves are not changed');
});

test('milder week: indoor and handed-off errands stay, and their hours stay taken', () => {
  const { hours, at, options, errand } = oneDay;
  const errands = [errand('in', 'lunch', 13), errand('help', 'mail', 14, { handedOff: true }), errand('a', 'dog', 8)];
  const { moves, stay } = milderWeek(errands, hours, options);
  assert.deepEqual(moves.map((m) => [m.id, m.to]), [['a', at(12)]]);
  assert.deepEqual(stay, []);
});

test('milder week: keeps to the hours set, to hours still ahead, and to gains worth having', () => {
  const { hours, at, options, errand } = oneDay;
  const late = milderWeek([errand('a', 'dog', 18)], hours, { ...options, now: at(14) + 60 });
  assert.deepEqual(late.moves.map((m) => m.to), [at(15)], 'hours that have passed are not offered');
  const evening = milderWeek([errand('a', 'dog', 18)], hours, { ...options, now: at(17) });
  assert.deepEqual(evening, { moves: [], stay: ['a'] }, 'nothing milder is left today');
  const narrow = milderWeek([errand('a', 'dog', 8, { from: 7, to: 10 })], hours, options);
  assert.deepEqual(narrow, { moves: [], stay: ['a'] });
  const best = milderWeek([errand('a', 'dog', 13)], hours, options);
  assert.deepEqual(best, { moves: [], stay: ['a'] });
  const started = milderWeek([errand('a', 'dog', 8)], hours, { ...options, now: at(8) + 60 });
  assert.deepEqual(started, { moves: [], stay: [] });
  assert.deepEqual(milderWeek([errand('a', 'dog', 8)], [], options), { moves: [], stay: [] }, 'no forecast, no proposal');
});

test('milder week: every errand keeps its day and none gets colder on 200 random weeks', () => {
  let seed = 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const today = '2026-12-22';
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  const now = epochForLocal(today, 9, TZ);
  for (let n = 0; n < 200; n++) {
    const hours = Array.from({ length: 168 }, (_, i) => ({ t: epochForLocal(today, 0, TZ) + i * HOUR, feels: Math.round(random() * 30) - 20 }));
    const errands = Array.from({ length: 8 }, (_, i) => makeErrand(`e${i}`, ['dog', 'bus', 'gas', 'mail', 'lunch'][i % 5], days[Math.floor(random() * 7)], 7 + i, TZ));
    const { moves } = milderWeek(errands, hours, { tz: TZ, days, now });
    const after = errands.map((e) => moves.find((m) => m.id === e.id)?.to ?? e.start);
    assert.equal(new Set(after).size, errands.length, `case ${n}: two errands share an hour`);
    for (const m of moves) {
      assert.equal(localParts(m.to, TZ).date, localParts(m.from, TZ).date);
      assert.ok(m.after - m.before >= 1 && m.to >= now);
    }
  }
});
