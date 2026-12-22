// Pure rules about errands: the worked example, and what the helper is allowed to search.
import { addDays, epochForLocal, findMildest, localParts, firstDateAfterWindow, HOUR } from './core.js';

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
 * Mildest start for one errand.
 * scope "day": the errand's own date. "any": every day shown. "after": the days after the window.
 */
export function mildestFor(errand, hours, { tz, days, now, scope, plan }) {
  const ownDate = localParts(errand.start, tz).date;
  let firstDate = days[0];
  let lastDate = days.at(-1);
  if (scope === 'day') { firstDate = ownDate; lastDate = ownDate; }
  if (scope === 'after') {
    const after = firstDateAfterWindow(ownDate, plan);
    if (!after || after > lastDate) return null;
    firstDate = after;
    // Stop before the next expected window starts.
    let end = after;
    while (end < lastDate && firstDateAfterWindow(addDays(end, 1), plan) === addDays(end, 1)) end = addDays(end, 1);
    lastDate = end;
  }
  return findMildest(hours, {
    tz, duration: errand.duration, fromHour: errand.from, toHour: errand.to,
    firstDate, lastDate, now: nextHour(now),
  });
}
