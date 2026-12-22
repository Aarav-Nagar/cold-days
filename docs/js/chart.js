// The timeline: days across, hours down, weather and treatment days together.
import { localParts, treatmentDay, inColdWindow, indexHours, formatTemp, temperatureColor, epochForLocal, addDays, errandWeather, HOUR } from './core.js';
import { h, weekday, monthDay, longDate, hourLabel } from './dom.js';

const FIRST_HOUR = 6;
const LAST_HOUR = 21;

export function describeErrand(ctx, errand) {
  const { plan, prefs, forecast } = ctx;
  const tz = plan.place.tz;
  const { date, hour } = localParts(errand.start, tz);
  const weather = errandWeather(new Map(forecast.hours.map((r) => [r.t, r])), errand.start, errand.duration);
  return {
    date, hour, weather,
    cold: inColdWindow(date, plan),
    when: `${longDate(date)} at ${hourLabel(hour)}`,
    temp: weather ? `feels like ${formatTemp(weather.min, prefs.unit)}${prefs.unit}` : 'no forecast yet',
  };
}

function dayHeader(ctx, date) {
  const t = treatmentDay(date, ctx.plan);
  const cold = inColdWindow(date, ctx.plan);
  let status = 'Before infusion';
  if (t) status = t.day === 0 ? `Infusion${t.expected ? ' (expected)' : ''}` : `Day ${t.day}`;
  return h('th', { scope: 'col', class: cold ? 'cold' : '' },
    h('span', { class: 'dow' }, date === ctx.days[0] ? 'Today' : weekday(date)),
    h('span', { class: 'date' }, monthDay(date)),
    h('span', { class: cold ? 'band' : 'noband' },
      h('span', {}, status),
      cold ? h('span', { class: 'bandword' }, 'avoid cold') : null));
}

export function renderChart(ctx, actions) {
  const { plan, prefs, days, forecast } = ctx;
  const tz = plan.place.tz;
  const byKey = indexHours(forecast.hours, tz);

  const starts = new Map();
  const continues = new Map();
  let first = FIRST_HOUR;
  let last = LAST_HOUR;
  for (const errand of plan.errands) {
    const p = localParts(errand.start, tz);
    if (!days.includes(p.date)) continue;
    const key = `${p.date}|${p.hour}`;
    starts.set(key, [...(starts.get(key) ?? []), errand]);
    for (let k = 1; k < errand.duration; k++) {
      const next = localParts(errand.start + k * HOUR, tz);
      continues.set(`${next.date}|${next.hour}`, errand);
    }
    first = Math.min(first, p.hour);
    last = Math.max(last, Math.min(23, p.hour + errand.duration - 1));
  }
  if (ctx.showNight) { first = 0; last = 23; }

  const rows = [];
  for (let hour = first; hour <= last; hour++) {
    const cells = days.map((date, column) => {
      const key = `${date}|${hour}`;
      const record = byKey.get(key);
      const epoch = record?.t ?? epochForLocal(date, hour, tz);
      const past = epoch !== null && epoch + HOUR <= ctx.now;
      const cold = inColdWindow(date, plan);
      const classes = [
        past && 'past',
        cold && 'incold',
        cold && (column === 0 || !inColdWindow(addDays(date, -1), plan)) && 'coldstart',
        cold && !inColdWindow(addDays(date, 1), plan) && 'coldend',
      ].filter(Boolean).join(' ');
      let temp;
      if (epoch === null) temp = h('span', { class: 'temp none' }, 'clock skips');
      else if (record?.feels === null || record?.feels === undefined) temp = h('span', { class: 'temp none' }, 'no data');
      else temp = h('span', { class: 'temp' }, formatTemp(record.feels, prefs.unit));
      const td = h('td', { class: classes, 'data-date': date, 'data-hour': hour }, temp,
        (starts.get(key) ?? []).map((errand) => tag(ctx, errand, actions)),
        continues.has(key) ? h('span', { class: 'cont' }, `${continues.get(key).short}, still`) : null);
      const color = temperatureColor(record?.feels ?? null);
      if (color) td.style.backgroundColor = `rgb(${color.join(',')})`;
      return td;
    });
    rows.push(h('tr', {}, h('th', { scope: 'row' }, hourLabel(hour)), cells));
  }

  const table = h('table', { class: 'chart' },
    h('caption', { class: 'sr' }, 'Feels-like temperature for each hour of the next seven days, with your errands and the days you set to avoid cold.'),
    h('thead', {}, h('tr', {}, h('th', { scope: 'col', class: 'corner' }, h('span', { class: 'sr' }, 'Hour')), days.map((d) => dayHeader(ctx, d)))),
    h('tbody', {}, rows));

  table.addEventListener('click', (event) => {
    if (event.target.closest('.errand') || !ctx.selected) return;
    const td = event.target.closest('td');
    if (td) actions.move(ctx.selected, td.dataset.date, Number(td.dataset.hour));
  });
  return table;
}

let suppressClick = false;

function tag(ctx, errand, actions) {
  const info = describeErrand(ctx, errand);
  const button = h('button', {
    type: 'button',
    class: `errand${errand.handedOff ? ' handed' : ''}`,
    'data-errand': errand.id,
    'data-focus': `errand-${errand.id}`,
    'aria-pressed': ctx.selected === errand.id ? 'true' : 'false',
    'aria-label': `${errand.name}, ${info.when}, ${info.temp}${info.cold ? ', inside your cold days' : ''}${errand.handedOff ? ', someone else will do it' : ''}. Arrow keys move it.`,
    onclick: () => {
      if (suppressClick) { suppressClick = false; return; }
      actions.select(errand.id);
    },
    onkeydown: (event) => {
      const step = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[event.key];
      if (step) {
        event.preventDefault();
        actions.nudge(errand.id, step[0], step[1]);
      } else if (event.key === 'Escape') {
        actions.select(null);
      }
    },
  }, h('span', { class: 'name' }, errand.short),
  errand.duration > 1 ? h('span', { class: 'extra' }, `${errand.duration} hours`) : null,
  errand.handedOff ? h('span', { class: 'extra' }, 'helper') : null);
  button.addEventListener('pointerdown', (event) => startDrag(event, button, errand, actions));
  return button;
}

function startDrag(down, button, errand, actions) {
  if (down.button !== 0) return;
  suppressClick = false;
  let ghost = null;
  let target = null;
  const mark = (td) => {
    target?.classList.remove('drop');
    target = td;
    target?.classList.add('drop');
  };
  const move = (event) => {
    if (!ghost) {
      if (Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY) < 8) return;
      ghost = h('div', { class: 'ghost', 'aria-hidden': 'true' }, errand.short);
      document.body.append(ghost);
    }
    event.preventDefault();
    ghost.style.transform = `translate(${event.clientX - 50}px, ${event.clientY - 60}px)`;
    const scroller = button.closest('.chart-scroll');
    const box = scroller.getBoundingClientRect();
    const edge = 48;
    if (event.clientY > Math.min(box.bottom, innerHeight) - edge) { scroller.scrollTop += 12; if (box.bottom > innerHeight) scrollBy(0, 12); }
    if (event.clientY < Math.max(box.top, 0) + edge + 90) scroller.scrollTop -= 12;
    if (event.clientX > box.right - edge) scroller.scrollLeft += 12;
    if (event.clientX < box.left + edge + 56) scroller.scrollLeft -= 12;
    mark(document.elementFromPoint(event.clientX, event.clientY)?.closest('td[data-date]') ?? null);
  };
  const end = (event) => {
    button.removeEventListener('pointermove', move);
    button.removeEventListener('pointerup', end);
    button.removeEventListener('pointercancel', end);
    if (!ghost) return;
    ghost.remove();
    // Swallow only the click that this pointer release may produce.
    suppressClick = true;
    setTimeout(() => { suppressClick = false; });
    const td = target;
    mark(null);
    if (event.type === 'pointerup' && td) actions.move(errand.id, td.dataset.date, Number(td.dataset.hour));
  };
  button.setPointerCapture(down.pointerId);
  button.addEventListener('pointermove', move);
  button.addEventListener('pointerup', end);
  button.addEventListener('pointercancel', end);
}
