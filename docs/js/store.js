// Everything the app remembers. It is kept in this browser's local storage and nowhere else.
import { localParts, isValidDate, epochForLocal } from './core.js';
import { exampleState, CHICAGO } from './plan.js';

const KEYS = { plan: 'colddays.plan', diary: 'colddays.diary', prefs: 'colddays.prefs' };

function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}
function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export const todayIn = (tz, now = Date.now() / 1000) => localParts(now, tz).date;

export const loadPrefs = () => ({ unit: 'F', phone: '', ...read(KEYS.prefs, {}) });
export const savePrefs = (prefs) => write(KEYS.prefs, prefs);
export const loadDiary = () => read(KEYS.diary, []);
export const saveDiary = (entries) => write(KEYS.diary, entries);

/** The person's own plan, or null if they have not made one. */
export function savedPlan() {
  const saved = read(KEYS.plan, null);
  if (saved && isValidDate(saved.infusionDate) && saved.place?.tz && Array.isArray(saved.errands)) {
    // Errands from days that have passed are dropped.
    const today = todayIn(saved.place.tz);
    saved.errands = saved.errands.filter((e) => localParts(e.start, saved.place.tz).date >= today);
    return saved;
  }
  return null;
}

export const loadPlan = () => savedPlan() ?? exampleState(todayIn(CHICAGO.tz));

export function savePlan(plan) {
  if (!plan.isExample) write(KEYS.plan, plan);
}

export function ownPlan(from) {
  return {
    isExample: false,
    infusionDate: from.infusionDate,
    cycleDays: from.cycleDays,
    windowDays: from.windowDays,
    place: from.place,
    errands: [],
  };
}

export function forgetEverything() {
  for (const key of Object.values(KEYS)) localStorage.removeItem(key);
}

/** Keeps each errand on the same local date and hour when the place changes. */
export function movePlace(plan, place) {
  const errands = plan.errands.map((e) => {
    const p = localParts(e.start, plan.place.tz);
    // An hour the new zone's clock skips becomes the hour after it.
    return { ...e, start: epochForLocal(p.date, p.hour, place.tz) ?? epochForLocal(p.date, p.hour + 1, place.tz) ?? e.start };
  });
  return { ...plan, place, errands };
}
