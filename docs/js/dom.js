// Small DOM helpers. Text is always set as text, never as HTML.
import { CLAIMS, sourceOf } from './sources.js';

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs ?? {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key === 'class') el.className = value;
    else if (key === 'value') el.value = value;
    else if (key === 'checked') el.checked = true;
    else el.setAttribute(key, value === true ? '' : value);
  }
  el.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}

const zoneFormat = new Map();
function format(date, options) {
  // `date` is a plain calendar date, so format it in UTC.
  const key = JSON.stringify(options);
  let f = zoneFormat.get(key);
  if (!f) zoneFormat.set(key, (f = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...options })));
  return f.format(new Date(`${date}T12:00:00Z`));
}
export const weekday = (date) => format(date, { weekday: 'short' });
export const monthDay = (date) => format(date, { month: 'short', day: 'numeric' });
export const longDate = (date) => format(date, { weekday: 'long', month: 'long', day: 'numeric' });
export const hourLabel = (hour) => `${hour % 12 || 12} ${hour < 12 ? 'AM' : 'PM'}`;

export const sourceLink = (claimId) => {
  const s = sourceOf(claimId);
  return h('a', { href: s.url, class: 'cite', target: '_blank', rel: 'noopener' }, s.short);
};

/** A sourced sentence with its link. */
export const claim = (id, tag = 'li') => h(tag, {}, CLAIMS[id].say, ' ', sourceLink(id));
export const claimList = (ids) => h('ul', { class: 'tips' }, ids.map((id) => claim(id)));
