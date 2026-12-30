// Pure rules about errands: the worked example, and what the helper is allowed to search.
import { addDays, epochForLocal, errandWeather, findMildest, localParts, firstDateAfterWindow, inColdWindow, HOUR } from './core.js';

export const CHICAGO = {
  name: 'Chicago, Illinois, United States', lat: 41.85, lon: -87.65, tz: 'America/Chicago',
};

/** Errands a person can add. `types` are what in the errand is cold. */
export const PRESETS = {
  dog: { name: 'Walk the dog', short: 'Dog walk', types: ['air', 'metal'], duration: 1, from: 7, to: 20 },
  bus: { name: 'Wait for the bus', short: 'Bus', types: ['air', 'metal'], duration: 1, from: 7, to: 19 },
  groceries: { name: 'Unload groceries', short: 'Groceries', types: ['air', 'metal', 'food'], duration: 1, from: 9, to: 20 },
  gas: { name: 'Get gas', short: 'Gas', types: ['air', 'metal'], duration: 1, from: 8, to: 20 },
  bins: { name: 'Take out the bins', short: 'Bins', types: ['air', 'metal'], duration: 1, from: 7, to: 21 },
  mail: { name: 'Get the mail', short: 'Mail', types: ['air', 'metal'], duration: 1, from: 9, to: 19 },
  lunch: { name: 'Make lunch from the fridge', short: 'Lunch', types: ['food', 'water'], duration: 1, from: 11, to: 15 },
  dishes: { name: 'Wash dishes', short: 'Dishes', types: ['water'], duration: 1, from: 8, to: 21 },
  other: { name: 'Another errand', short: 'Errand', types: ['air'], duration: 1, from: 8, to: 20 },
};

export function makeErrand(id, preset, date, hour, tz) {
  const p = PRESETS[preset] ?? PRESETS.other;
  return {
    id, preset, name: p.name, short: p.short, types: [...p.types],
    duration: p.duration, from: p.from, to: p.to,
    start: epochForLocal(date, hour, tz), handedOff: false,
  };
}

/** The worked example. Rosa is made up. Infusion was yesterday. */
export function exampleState(today) {
  const tz = CHICAGO.tz;
  const plan = [
    ['dog', 0, 18], ['groceries', 1, 17], ['bins', 2, 7], ['bus', 3, 8], ['gas', 6, 9],
  ];
  return {
    isExample: true,
    infusionDate: addDays(today, -1),
    cycleDays: 14,
    windowDays: 5,
    place: { ...CHICAGO },
    errands: plan.map(([preset, offset, hour], i) =>
      makeErrand(`ex${i + 1}`, preset, addDays(today, offset), hour, tz)),
  };
}

/** The first hour boundary that has not started yet. */
export const nextHour = (now) => Math.ceil(now / HOUR) * HOUR;

/**
 * Mildest start for one errand, as { best, coldOption }.
 * scope "day": the errand's own date. "after": the days after the window.
 * scope "any": days outside the window come first. `coldOption` is a milder hour
 * inside the window, offered separately so it is never picked silently.
 */
export function mildestFor(errand, hours, { tz, days, now, scope, plan }) {
  const ownDate = localParts(errand.start, tz).date;
  const search = (firstDate, lastDate, allowDate) => findMildest(hours, {
    tz, duration: errand.duration, fromHour: errand.from, toHour: errand.to,
    firstDate, lastDate, now: nextHour(now), allowDate,
  });
  if (scope === 'day') return { best: search(ownDate, ownDate), coldOption: null };
  if (scope === 'after') {
    const after = firstDateAfterWindow(ownDate, plan);
    if (!after || after > days.at(-1)) return { best: null, coldOption: null };
    // Stop before the next expected window starts.
    let end = after;
    while (end < days.at(-1) && !inColdWindow(addDays(end, 1), plan)) end = addDays(end, 1);
    return { best: search(after, end), coldOption: null };
  }
  const best = search(days[0], days.at(-1), (date) => !inColdWindow(date, plan));
  const cold = search(days[0], days.at(-1), (date) => inColdWindow(date, plan));
  return { best, coldOption: cold && (!best || cold.min > best.min) ? cold : null };
}

/** Moving everything for less than this many degrees Celsius is not worth the trouble. */
const WORTH_MOVING = 1;

/**
 * A milder hour for each outdoor errand, on the day it already has. Nothing is moved here.
 *
 * Errands are placed one at a time, coldest first, and each gets the mildest allowed start
 * that shares no hour with another errand. That is a simple order, not a search of every
 * combination. Errands someone else will do, or that have started, stay where they are.
 * With onlyOne, compare each move against the original calendar. A slot freed
 * by a different proposal is still occupied. Prefer the largest increase in
 * minimum apparent temperature, breaking ties by the colder, earlier errand.
 * Returns { moves: [{ id, from, to, before, after }], stay: [id] }.
 */
export function milderWeek(errands, hours, { tz, days, now, onlyOne = false }) {
  const byTime = new Map(hours.map((r) => [r.t, r]));
  const starts = new Map(errands.map((e) => [e.id, e.start]));
  const movable = errands
    .filter((e) => e.types.includes('air') && !e.handedOff && e.start >= nextHour(now) && days.includes(localParts(e.start, tz).date))
    .map((errand) => ({ errand, before: errandWeather(byTime, errand.start, errand.duration) }))
    .filter((x) => x.before)
    .sort((a, b) => a.before.min - b.before.min || a.errand.start - b.errand.start);

  const moves = [];
  const stay = [];
  for (const { errand, before } of movable) {
    const taken = new Set(errands.filter((e) => e.id !== errand.id)
      .flatMap((e) => Array.from({ length: e.duration }, (_, k) => starts.get(e.id) + k * HOUR)));
    const date = localParts(errand.start, tz).date;
    const best = findMildest(hours, {
      tz, duration: errand.duration, fromHour: errand.from, toHour: errand.to,
      firstDate: date, lastDate: date, now: nextHour(now), taken,
    });
    if (!best || best.min - before.min < WORTH_MOVING) { stay.push(errand.id); continue; }
    if (!onlyOne) starts.set(errand.id, best.start);
    moves.push({ id: errand.id, from: errand.start, to: best.start, before: before.min, after: best.min });
  }
  if (onlyOne) {
    moves.sort((a, b) => (b.after - b.before) - (a.after - a.before));
    return { moves: moves.slice(0, 1), stay: [...stay, ...moves.slice(1).map(m => m.id)] };
  }
  return { moves: moves.sort((a, b) => a.to - b.to), stay };
}

/**
 * Start times to ring on the chart while an errand is picked up: the mildest on each
 * day, and `best`, the mildest of all outside the cold days.
 */
export function mildestHints(errand, hours, options) {
  const perDay = options.days
    .map((date) => mildestFor({ ...errand, start: epochForLocal(date, 12, options.tz) }, hours, { ...options, scope: 'day' }).best)
    .filter(Boolean)
    .map((found) => found.start);
  const best = mildestFor(errand, hours, { ...options, scope: 'any' }).best;
  return { perDay, best: best?.start ?? null };
}

/**
 * Made-up diary entries for the made-up person. They are shown, never saved.
 * Day 0 of this cycle and two days of the cycle before it, so none is in the future.
 */
export function exampleDiary({ infusionDate, cycleDays }) {
  const last = addDays(infusionDate, -cycleDays);
  const entry = (n, date, time, signs, strength, duration, trigger, note) =>
    ({ id: `made-up-${n}`, madeUp: true, when: `${date}T${time}`, symptoms: signs, strength, duration, trigger, note });
  return [
    entry(1, addDays(last, 1), '08:10', ['tingleHands'], 'Medium', 'A few minutes', 'Metal (car, keys, handle)', 'Touched the car door without gloves.'),
    entry(2, addDays(last, 2), '12:30', ['tingleMouth', 'jaw'], 'Medium', 'A few minutes', 'Cold drink or food', 'Water from the fridge.'),
    entry(3, addDays(last, 4), '17:45', ['numb'], 'A little', 'Under an hour', 'Cold air outside', 'Short walk to the mailbox.'),
    entry(4, infusionDate, '16:20', ['coldPain', 'tingleHands'], 'A lot', 'A few minutes', 'Fridge or freezer', 'Took a frozen bag out.'),
  ];
}
