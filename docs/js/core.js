// Pure logic: dates, treatment days, forecast hours and the mildest-hour search.
// No DOM, no network. Times are epoch seconds. Dates are "YYYY-MM-DD" in the place's time zone.

export const HOUR = 3600;

const formatters = new Map();
function formatterFor(tz) {
  let f = formatters.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    });
    formatters.set(tz, f);
  }
  return f;
}

/** Local calendar date and hour of an instant in a time zone. */
export function localParts(epoch, tz) {
  const p = {};
  for (const { type, value } of formatterFor(tz).formatToParts(new Date(epoch * 1000))) p[type] = value;
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), minute: Number(p.minute) };
}

// Calendar arithmetic is done in UTC on purpose: it has no daylight-saving jumps.
const dayNumber = (date) => {
  const [y, m, d] = date.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
};
export const addDays = (date, n) => new Date((dayNumber(date) + n) * 86400000).toISOString().slice(0, 10);
export const daysBetween = (from, to) => dayNumber(to) - dayNumber(from);
export const dateRange = (first, count) => Array.from({ length: count }, (_, i) => addDays(first, i));

export function isValidDate(date) {
  return typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) && addDays(date, 0) === date;
}

/**
 * Where a date sits in treatment. Day 0 is infusion day.
 * Infusions after the entered one are projected every `cycleDays` and marked `expected`.
 * Returns null before the first entered infusion.
 */
export function treatmentDay(date, { infusionDate, cycleDays }) {
  const since = daysBetween(infusionDate, date);
  if (since < 0) return null;
  const cycles = cycleDays > 0 ? Math.floor(since / cycleDays) : 0;
  return {
    day: since - cycles * (cycleDays > 0 ? cycleDays : 0),
    infusion: addDays(infusionDate, cycles * (cycleDays > 0 ? cycleDays : 0)),
    expected: cycles > 0,
  };
}

/** True on infusion day and on each of the `windowDays` days after it. */
export function inColdWindow(date, plan) {
  const t = treatmentDay(date, plan);
  return t !== null && t.day <= plan.windowDays;
}

/** The first date on or after `from` that is outside the window, or null if there is none within a year. */
export function firstDateAfterWindow(from, plan) {
  for (let i = 0; i <= 366; i++) {
    const date = addDays(from, i);
    if (!inColdWindow(date, plan)) return date;
  }
  return null;
}

/** The instant at which a local hour starts. Returns null for an hour the clock skips. */
export function epochForLocal(date, hour, tz) {
  const [y, m, d] = date.split('-').map(Number);
  const guess = Date.UTC(y, m - 1, d, hour) / 1000;
  // Zone offsets lie between -12 and +14 hours, in steps of 15 minutes.
  for (let offset = 14 * HOUR; offset >= -12 * HOUR; offset -= 900) {
    const t = guess - offset;
    const p = localParts(t, tz);
    if (p.date === date && p.hour === hour && p.minute === 0) return t;
  }
  return null;
}

/** Turns an Open-Meteo response (timeformat=unixtime) into hour records. */
export function parseForecast(json) {
  const h = json?.hourly;
  if (!h || !Array.isArray(h.time) || !Array.isArray(h.apparent_temperature) || !json.timezone) {
    throw new Error('Forecast reply was not in the expected shape');
  }
  const number = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  return {
    tz: json.timezone,
    hours: h.time.map((t, i) => ({
      t,
      feels: number(h.apparent_temperature[i]),
      air: number(h.temperature_2m?.[i]),
    })),
  };
}

/** Map of "date|hour" to the hour record. On a repeated clock hour the first one wins. */
export function indexHours(hours, tz) {
  const map = new Map();
  for (const record of hours) {
    const { date, hour } = localParts(record.t, tz);
    const key = `${date}|${hour}`;
    if (!map.has(key)) map.set(key, record);
  }
  return map;
}

/**
 * Exact search for the mildest start time of an errand.
 *
 * A start is allowed when every hour of the errand has a forecast, the hours follow
 * each other, all fall on one local date inside [firstDate, lastDate] that `allowDate` accepts, every local
 * hour h satisfies fromHour <= h < toHour, no hour is in `taken`, and the start is not before `now`.
 * Mildest means: highest coldest hour, then highest average, then earliest.
 */
export function findMildest(hours, { tz, duration = 1, fromHour, toHour, firstDate, lastDate, now, allowDate = () => true, taken = new Set() }) {
  const sorted = [...hours].sort((a, b) => a.t - b.t);
  const parts = sorted.map((r) => localParts(r.t, tz));
  let best = null;
  for (let i = 0; i + duration <= sorted.length; i++) {
    if (sorted[i].t < now) continue;
    const date = parts[i].date;
    if (date < firstDate || date > lastDate || !allowDate(date)) continue;
    let min = Infinity;
    let sum = 0;
    let ok = true;
    for (let k = 0; k < duration; k++) {
      const r = sorted[i + k];
      const p = parts[i + k];
      if (r.feels === null || taken.has(r.t) || p.date !== date || p.hour < fromHour || p.hour >= toHour ||
          r.t !== sorted[i].t + k * HOUR) { ok = false; break; }
      min = Math.min(min, r.feels);
      sum += r.feels;
    }
    if (!ok) continue;
    const mean = sum / duration;
    if (!best || min > best.min || (min === best.min && mean > best.mean)) {
      best = { start: sorted[i].t, min, mean };
    }
  }
  return best;
}

/** Coldest and average feels-like over an errand, or null if any hour has no forecast. */
export function errandWeather(hoursByTime, start, duration) {
  const values = [];
  for (let k = 0; k < duration; k++) {
    const v = hoursByTime.get(start + k * HOUR)?.feels;
    if (v === null || v === undefined) return null;
    values.push(v);
  }
  return { min: Math.min(...values), mean: values.reduce((a, b) => a + b, 0) / values.length };
}

export const toUnit = (celsius, unit) => (unit === 'C' ? celsius : (celsius * 9) / 5 + 32);
export const formatTemp = (celsius, unit) =>
  celsius === null || celsius === undefined ? '' : `${Math.round(toUnit(celsius, unit)) || 0}°`;

// Chart colours run from blue (colder) to sand (warmer). They describe the weather only:
// no step on this scale is a safe or unsafe temperature.
const STOPS = [
  [-25, [126, 152, 204]],
  [-12, [142, 175, 220]],
  [-5, [168, 204, 234]],
  [2, [200, 228, 240]],
  [9, [232, 240, 226]],
  [15, [250, 231, 178]],
  [28, [243, 196, 140]],
];
export function temperatureColor(celsius) {
  if (celsius === null || celsius === undefined) return null;
  const c = Math.min(Math.max(celsius, STOPS[0][0]), STOPS.at(-1)[0]);
  const i = Math.max(1, STOPS.findIndex(([t]) => t >= c));
  const [t0, a] = STOPS[i - 1];
  const [t1, b] = STOPS[i];
  const f = (c - t0) / (t1 - t0);
  return a.map((v, k) => Math.round(v + (b[k] - v) * f));
}

function relativeLuminance(rgb) {
  const [r, g, b] = rgb.map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrastRatio(a, b) {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** A made-up winter day shape, used only when the real forecast cannot be loaded. */
export function sampleForecast(tz, firstDate, days = 8) {
  const start = epochForLocal(firstDate, 0, tz) ?? epochForLocal(firstDate, 1, tz);
  const dayOffsets = [0, -2, -5, -3, 1, 3, -1, -4];
  const hours = [];
  for (let i = 0; i < days * 24; i++) {
    const t = start + i * HOUR;
    const { date, hour } = localParts(t, tz);
    const swing = 4 * Math.cos(((hour - 14) / 24) * 2 * Math.PI);
    const air = -2 + swing + dayOffsets[((daysBetween(firstDate, date) % 8) + 8) % 8];
    hours.push({ t, air: Math.round(air * 10) / 10, feels: Math.round((air - 5) * 10) / 10 });
  }
  return { tz, hours };
}
