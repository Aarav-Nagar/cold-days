// The timeline drawn as a weather picture. A real table holds the hours (for screen
// readers, pointing and dropping) and a canvas behind it paints temperature as one field.
import { localParts, treatmentDay, inColdWindow, indexHours, formatTemp, temperatureColor, epochForLocal, addDays, errandWeather, HOUR } from './core.js';
import { mildestHints } from './plan.js';
import { h, weekday, monthDay, longDate, hourLabel } from './dom.js';

const FIRST_HOUR = 6;
const LAST_HOUR = 21;
const TARGET = 48;

export const isOutdoors = (errand) => errand.types.includes('air');

export function describeErrand(ctx, errand) {
  const { plan, prefs, forecast } = ctx;
  const { date, hour } = localParts(errand.start, plan.place.tz);
  const weather = isOutdoors(errand)
    ? errandWeather(new Map(forecast.hours.map((r) => [r.t, r])), errand.start, errand.duration)
    : null;
  let temp = '';
  if (isOutdoors(errand)) temp = weather ? `feels like ${formatTemp(weather.min, prefs.unit)}${prefs.unit}` : 'no forecast yet';
  return { date, hour, weather, temp, cold: inColdWindow(date, plan), when: `${longDate(date)} at ${hourLabel(hour)}` };
}

/** "14° to 34°F", or an empty string for an indoor errand or a missing forecast. */
export function changeText(ctx, before, after) {
  if (!before.weather || !after.weather) return '';
  const unit = ctx.prefs.unit;
  return `${formatTemp(before.weather.min, unit)}${unit} to ${formatTemp(after.weather.min, unit)}${unit}`;
}

function dayHeader(ctx, date, byKey) {
  const t = treatmentDay(date, ctx.plan);
  const cold = inColdWindow(date, ctx.plan);
  let status = 'Before infusion';
  if (t) status = t.day === 0 ? `Infusion${t.expected ? ' (expected)' : ''}` : `Day ${t.day}`;
  const values = Array.from({ length: 24 }, (_, hour) => byKey.get(`${date}|${hour}`)?.feels)
    .filter((v) => v !== null && v !== undefined);
  const temp = (v) => formatTemp(v, ctx.prefs.unit);
  return h('th', { scope: 'col', class: cold ? 'cold' : '' },
    h('span', { class: 'dow' }, `${date === ctx.days[0] ? 'Today' : weekday(date)} `,
      h('span', { class: 'date' }, date === ctx.days[0] ? '' : String(Number(date.slice(8))), h('span', { class: 'sr' }, ` ${monthDay(date)}`))),
    values.length ? h('span', { class: 'hilo' },
      h('span', { class: 'sr' }, 'High and low: '),
      h('strong', {}, temp(Math.max(...values))), ' / ', temp(Math.min(...values))) : null,
    h('span', { class: cold ? 'band' : 'noband' },
      h('span', {}, status),
      cold ? h('span', { class: 'bandword' }, 'avoid cold') : null));
}

/** Errands that would cover each other share the day's width. */
function laneLayout(errands, tz, days, rowHeight) {
  const layout = new Map();
  for (const date of days) {
    const list = errands
      .map((e) => ({ e, hour: localParts(e.start, tz).hour, date: localParts(e.start, tz).date }))
      .filter((x) => x.date === date)
      .sort((a, b) => a.hour - b.hour);
    let cluster = [];
    let ends = [];
    const close = () => {
      for (const item of cluster) layout.set(item.id, { lane: item.lane, lanes: ends.length });
      cluster = [];
      ends = [];
    };
    for (const { e, hour } of list) {
      const rows = Math.max(e.duration, Math.ceil(TARGET / rowHeight));
      if (ends.length && ends.every((end) => end <= hour)) close();
      let lane = ends.findIndex((end) => end <= hour);
      if (lane < 0) lane = ends.length;
      ends[lane] = hour + rows;
      cluster.push({ id: e.id, lane });
    }
    close();
  }
  return layout;
}

export function renderChart(ctx, actions) {
  const { plan, prefs, days, forecast } = ctx;
  const tz = plan.place.tz;
  const byKey = indexHours(forecast.hours, tz);
  const rowHeight = matchMedia('(pointer: coarse)').matches ? TARGET : 34;

  const starts = new Map();
  let first = FIRST_HOUR;
  let last = LAST_HOUR;
  for (const errand of plan.errands) {
    const p = localParts(errand.start, tz);
    if (!days.includes(p.date)) continue;
    const key = `${p.date}|${p.hour}`;
    starts.set(key, [...(starts.get(key) ?? []), errand]);
    first = Math.min(first, p.hour);
    last = Math.max(last, Math.min(23, p.hour + errand.duration - 1));
  }
  if (ctx.showNight) { first = 0; last = 23; }
  const lanes = laneLayout(plan.errands, tz, days, rowHeight);

  const rows = [];
  const colors = [];
  for (let hour = first; hour <= last; hour++) {
    const line = [];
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
      line.push(temperatureColor(record?.feels ?? null));
      return h('td', { class: classes, 'data-date': date, 'data-hour': hour }, temp,
        (starts.get(key) ?? []).map((errand) => tag(ctx, errand, lanes.get(errand.id), actions)));
    });
    colors.push(line);
    rows.push(h('tr', {}, h('th', { scope: 'row' }, hourLabel(hour)), cells));
  }

  const table = h('table', { class: `chart${ctx.showNumbers ? ' allnums' : ''}` },
    h('caption', { class: 'sr' }, 'Feels-like temperature for each hour of the next seven days, with your errands and the days you set to avoid cold.'),
    h('thead', {}, h('tr', {}, h('th', { scope: 'col', class: 'corner' }, h('span', { class: 'sr' }, 'Hour')), days.map((d) => dayHeader(ctx, d, byKey)))),
    h('tbody', {}, rows));

  table.addEventListener('click', (event) => {
    if (event.target.closest('.errand') || !ctx.selected) return;
    const td = event.target.closest('td');
    if (td) actions.move(ctx.selected, td.dataset.date, Number(td.dataset.hour));
  });

  const canvas = h('canvas', { class: 'field', 'aria-hidden': 'true' });
  const wrap = h('div', { class: 'chart-wrap' }, canvas, table);
  paintHints(wrap, ctx, ctx.selected);
  // Size is known only once the table is on the page, so the caller paints it there.
  // The observer covers later changes; its first call can come late on a cold start.
  const paint = () => paintField(canvas, table, colors);
  new ResizeObserver(paint).observe(table);
  return { wrap, paint };
}

/**
 * One pixel per hour, stretched smoothly over the table body. The colour is exact at the
 * middle of each hour and day; the blend between neighbours is only for the eye.
 */
function paintField(canvas, table, colors) {
  const cells = table.querySelectorAll('tbody td');
  if (!cells.length || !table.offsetWidth) return;
  const start = cells[0];
  const end = cells[cells.length - 1];
  const left = start.offsetLeft;
  const top = start.offsetTop;
  const width = end.offsetLeft + end.offsetWidth - left;
  const height = end.offsetTop + end.offsetHeight - top;
  Object.assign(canvas.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` });
  canvas.width = width;
  canvas.height = height;

  const small = document.createElement('canvas');
  small.width = colors[0].length;
  small.height = colors.length;
  const image = small.getContext('2d').createImageData(small.width, small.height);
  colors.flat().forEach((color, i) => image.data.set([...(color ?? [255, 255, 255]), 255], i * 4));
  small.getContext('2d').putImageData(image, 0, 0);

  const g = canvas.getContext('2d');
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(small, 0, 0, width, height);
}

/** Rings the mildest hours for an errand, so they can be seen while moving it. */
export function paintHints(root, ctx, errandId) {
  for (const td of root.querySelectorAll('td.mild, td.mildest')) td.classList.remove('mild', 'mildest');
  const errand = ctx.plan.errands.find((e) => e.id === errandId);
  if (!errand || !isOutdoors(errand)) return;
  const tz = ctx.plan.place.tz;
  const cellFor = (start) => {
    const p = localParts(start, tz);
    return root.querySelector(`td[data-date="${p.date}"][data-hour="${p.hour}"]`);
  };
  const { perDay, best } = mildestHints(errand, ctx.forecast.hours, { tz, days: ctx.days, now: ctx.now, plan: ctx.plan });
  for (const start of perDay) cellFor(start)?.classList.add('mild');
  if (best !== null) cellFor(best)?.classList.add('mildest');
}

let suppressClick = false;

function tag(ctx, errand, place, actions) {
  const info = describeErrand(ctx, errand);
  const weather = info.weather ? formatTemp(info.weather.min, ctx.prefs.unit) : null;
  const button = h('button', {
    type: 'button',
    class: `errand${errand.handedOff ? ' handed' : ''}`,
    'data-errand': errand.id,
    'data-focus': `errand-${errand.id}`,
    'aria-pressed': ctx.selected === errand.id ? 'true' : 'false',
    'aria-label': [errand.name, info.when, info.temp, info.cold ? 'inside your cold days' : '', errand.handedOff ? 'someone else will do it' : '']
      .filter(Boolean).join(', ') + '. Arrow keys move it.',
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
  errand.handedOff ? h('span', { class: 'extra' }, 'helper') : weather ? h('span', { class: 'extra' }, weather) : null);
  if (place) {
    button.style.left = `calc(${(place.lane * 100) / place.lanes}% + 2px)`;
    button.style.width = `calc(${100 / place.lanes}% - 4px)`;
  }
  button.style.height = `max(${TARGET}px, calc(${errand.duration} * var(--row) - 2px))`;
  button.addEventListener('pointerdown', (event) => startDrag(event, button, ctx, errand, actions));
  return button;
}

/** The hour under a point, found by position so that an errand on top does not hide it. */
function cellAt(root, x, y) {
  return [...root.querySelectorAll('tbody td')].find((td) => {
    const r = td.getBoundingClientRect();
    return x >= r.left && x < r.right && y >= r.top && y < r.bottom;
  }) ?? null;
}

function startDrag(down, button, ctx, errand, actions) {
  if (down.button !== 0) return;
  suppressClick = false;
  let ghost = null;
  let note = null;
  let target = null;
  const wrap = button.closest('.chart-wrap');
  const before = describeErrand(ctx, errand);
  const mark = (td) => {
    if (td === target) return;
    target?.classList.remove('drop');
    target = td;
    target?.classList.add('drop');
    if (!note || !td) return;
    const start = epochForLocal(td.dataset.date, Number(td.dataset.hour), ctx.plan.place.tz);
    const after = start === null ? null : describeErrand(ctx, { ...errand, start });
    note.textContent = (after && changeText(ctx, before, after)) || `${weekday(td.dataset.date)} ${hourLabel(Number(td.dataset.hour))}`;
  };
  const move = (event) => {
    if (!ghost) {
      if (Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY) < 8) return;
      note = h('span', {}, before.temp);
      ghost = h('div', { class: 'ghost', 'aria-hidden': 'true' }, h('strong', {}, errand.short), note);
      document.body.append(ghost);
      // Redrawing now would drop the pointer capture, so only classes change.
      paintHints(wrap, ctx, errand.id);
    }
    event.preventDefault();
    ghost.style.transform = `translate(${Math.max(4, Math.min(innerWidth - 164, event.clientX - 80))}px, ${event.clientY - 92}px)`;
    const scroller = button.closest('.chart-scroll');
    const box = scroller.getBoundingClientRect();
    const edge = 40;
    if (event.clientY > Math.min(box.bottom, innerHeight) - edge) { scroller.scrollTop += 10; if (box.bottom > innerHeight) scrollBy(0, 10); }
    if (event.clientY < Math.max(box.top, 0) + edge) { scroller.scrollTop -= 10; scrollBy(0, -10); }
    if (event.clientX > box.right - edge) scroller.scrollLeft += 10;
    if (event.clientX < box.left + edge + 56) scroller.scrollLeft -= 10;
    mark(cellAt(wrap, event.clientX, event.clientY));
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
    paintHints(wrap, ctx, ctx.selected);
    if (event.type === 'pointerup' && td) actions.move(errand.id, td.dataset.date, Number(td.dataset.hour));
  };
  button.setPointerCapture(down.pointerId);
  button.addEventListener('pointermove', move);
  button.addEventListener('pointerup', end);
  button.addEventListener('pointercancel', end);
}
