// Beside the chart: the errand you picked, or the list of errands.
import { localParts, formatTemp, inColdWindow } from './core.js';
import { PRESETS } from './plan.js';
import { TYPES, ERRAND_DETAIL } from './content.js';
import { h, claim, claimList, weekday, monthDay, longDate, hourLabel } from './dom.js';
import { describeErrand, isOutdoors } from './chart.js';

const hourOptions = (from, to, selected) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i).map((hour) =>
    h('option', { value: hour, selected: hour === selected }, hour === 24 ? 'midnight' : hourLabel(hour)));

const dayOptions = (days, selected) =>
  days.map((d) => h('option', { value: d, selected: d === selected }, `${weekday(d)}, ${monthDay(d)}`));

function errandList(ctx, actions) {
  const rows = [...ctx.plan.errands]
    .sort((a, b) => a.start - b.start)
    .map((errand) => {
      const info = describeErrand(ctx, errand);
      return h('li', {}, h('button', { type: 'button', class: 'row', 'data-focus': `row-${errand.id}`, onclick: () => actions.select(errand.id, true) },
        h('span', { class: 'row-name' }, errand.name),
        h('span', {}, [`${weekday(info.date)} ${hourLabel(info.hour)}`, info.temp].filter(Boolean).join(', ')),
        errand.handedOff ? h('span', { class: 'note' }, 'Someone else will do it')
          : info.cold ? h('span', { class: 'flag' }, 'Cold day') : null));
    });

  const preset = h('select', { name: 'preset' }, Object.entries(PRESETS).map(([key, p]) => h('option', { value: key }, p.name)));
  const day = h('select', { name: 'day' }, dayOptions(ctx.days, ctx.days[1]));
  const hour = h('select', { name: 'hour' }, hourOptions(0, 23, 10));
  const form = h('form', { class: 'add', onsubmit: (event) => { event.preventDefault(); actions.add(preset.value, day.value, Number(hour.value)); } },
    h('h3', {}, 'Add an errand'),
    h('label', {}, 'What', preset),
    h('label', {}, 'Day', day),
    h('label', {}, 'Time', hour),
    h('button', { type: 'submit', class: 'primary', 'data-focus': 'add' }, 'Add to chart'));

  return [
    h('h2', {}, 'Errands'),
    weekBlock(ctx, actions),
    rows.length ? h('ul', { class: 'errands' }, rows) : h('p', {}, 'No errands yet. Add the first one below.'),
    form,
  ];
}

function mildestBlock(ctx, errand, actions) {
  const from = h('select', { 'data-focus': 'from', onchange: () => actions.window(errand.id, Number(from.value), errand.to) }, hourOptions(0, 23, errand.from));
  const to = h('select', { 'data-focus': 'to', onchange: () => actions.window(errand.id, errand.from, Number(to.value)) }, hourOptions(1, 24, errand.to));
  const suggestion = ctx.suggestion?.id === errand.id ? ctx.suggestion : null;
  let result = null;
  if (suggestion) {
    const { best, coldOption } = suggestion;
    const offer = (found, { note, label, primary }) => {
      const p = localParts(found.start, ctx.plan.place.tz);
      return h('div', { class: `result${primary ? '' : ' warn'}` },
        h('p', {}, h('strong', {}, `${weekday(p.date)}, ${hourLabel(p.hour)}`),
          ` ${note} It feels like ${formatTemp(found.min, ctx.prefs.unit)}${ctx.prefs.unit}, so get ready for cold.`),
        inColdWindow(p.date, ctx.plan) ? h('p', {}, h('strong', {}, 'This is one of your cold days.')) : null,
        found.start === errand.start
          ? h('p', {}, 'Your errand is already there.')
          : h('button', { type: 'button', class: primary ? 'primary' : '', 'data-focus': primary ? 'apply' : 'apply-cold', onclick: () => actions.move(errand.id, p.date, p.hour) }, label));
    };
    const outside = suggestion.scope === 'any' ? 'is the mildest outside your cold days.' : 'is the mildest.';
    result = [
      best ? offer(best, { note: outside, label: 'Move it there', primary: true }) : null,
      coldOption ? offer(coldOption, {
        note: best ? 'is milder, but it falls in your cold days.' : 'is the only choice, and it falls in your cold days.',
        label: 'Move to this cold day', primary: false,
      }) : null,
      !best && !coldOption ? h('p', { class: 'result' }, 'No hour fits. Try a wider time range or another day.') : null,
    ];
  }
  return h('section', {},
    h('h3', {}, 'Find the mildest hour'),
    h('div', { class: 'pair' }, h('label', {}, 'Not before', from), h('label', {}, 'Done by', to)),
    h('div', { class: 'buttons' },
      h('button', { type: 'button', 'data-focus': 'find-day', onclick: () => actions.find(errand.id, 'day') }, 'Same day'),
      h('button', { type: 'button', 'data-focus': 'find-any', onclick: () => actions.find(errand.id, 'any') }, 'Any of 7 days')),
    h('p', { class: 'help' }, '“Any of 7 days” looks outside your cold days first.'),
    h('div', { 'aria-live': 'polite' }, result));
}

function detail(ctx, errand, actions) {
  const info = describeErrand(ctx, errand);
  const detailText = ERRAND_DETAIL[errand.preset] ?? ERRAND_DETAIL.other;
  const day = h('select', { 'data-focus': 'day', onchange: () => actions.move(errand.id, day.value, info.hour) }, dayOptions(ctx.days, info.date));
  const time = h('select', { 'data-focus': 'time', onchange: () => actions.move(errand.id, info.date, Number(time.value)) }, hourOptions(0, 23, info.hour));

  const window = info.cold
    ? h('section', { class: 'coldbox' },
      h('h3', {}, 'This is one of your cold days'),
      h('p', {}, h('strong', {}, 'Can it wait, or can someone else do it?')),
      h('div', { class: 'buttons' },
        h('button', { type: 'button', 'data-focus': 'hand', 'aria-pressed': errand.handedOff ? 'true' : 'false', onclick: () => actions.hand(errand.id) },
          errand.handedOff ? 'Someone else is doing it' : 'Someone else can'),
        h('button', { type: 'button', 'data-focus': 'find-after', onclick: () => actions.find(errand.id, 'after') }, 'Wait until after')),
      h('ul', { class: 'tips' }, claim('windowFive'), claim('windowSeveral')))
    : h('p', { class: 'outside' }, 'This is outside the days you set. Cold may still bother you, so keep your gloves close.');

  return [
    h('button', { type: 'button', class: 'back', 'data-focus': 'back', onclick: () => actions.select(null) }, 'All errands'),
    h('h2', { tabindex: '-1', 'data-focus': 'detail-title' }, errand.name),
    h('p', { class: 'when' }, `${longDate(info.date)}, ${hourLabel(info.hour)}. `,
      !isOutdoors(errand) ? 'Indoors, so the weather does not change it.'
        : info.weather ? `Feels like ${formatTemp(info.weather.min, ctx.prefs.unit)}${ctx.prefs.unit} at the coldest.` : 'No forecast for this time yet.'),
    window,
    isOutdoors(errand) ? mildestBlock(ctx, errand, actions) : null,
    h('section', {},
      h('h3', {}, 'What is cold here, and how to get ready'),
      errand.types.map((type) => h('div', { class: 'kind' },
        h('h4', {}, TYPES[type].label),
        h('p', {}, detailText[type]),
        claimList(TYPES[type].claims))),
      detailText.claims ? claimList(detailText.claims) : null,
      h('p', { class: 'ours' }, h('strong', {}, 'Our idea, not medical advice: '), detailText.idea),
      h('p', { class: 'ours' }, 'The sources name car doors, mailboxes, steering wheels and “most metals”. Other objects listed here are our own examples.')),
    h('section', {},
      h('h3', {}, 'Change the time'),
      h('div', { class: 'pair' }, h('label', {}, 'Day', day), h('label', {}, 'Hour', time)),
      h('button', { type: 'button', class: 'quiet', 'data-focus': 'remove', onclick: () => actions.remove(errand.id) }, 'Remove this errand')),
  ];
}

/** One list for the whole week: what would move, shown before anything does. */
function weekBlock(ctx, actions) {
  const { week, plan } = ctx;
  if (!ctx.forecast.hours.length || !plan.errands.some(isOutdoors)) return null;
  if (!week) {
    return h('section', { class: 'week' },
      h('button', { type: 'button', class: 'primary', 'data-focus': 'find-week', onclick: () => actions.findWeek() }, 'Find milder hours for all'),
      h('p', { class: 'help' }, 'Each errand keeps its day. You see the list before anything moves.'));
  }
  const { moves } = week;
  const heading = (text) => h('h3', { tabindex: '-1', 'data-focus': 'week-title' }, text);
  if (!moves.length) {
    return h('section', { class: 'week' }, heading('No milder hours found'),
      h('p', {}, 'No free hour on the same day is clearly milder, within the times you set.'),
      h('button', { type: 'button', 'data-focus': 'drop-week', onclick: actions.dropWeek }, 'OK'));
  }
  const unit = ctx.prefs.unit;
  const at = (t, feels) => `${hourLabel(localParts(t, plan.place.tz).hour)}, ${formatTemp(feels, unit)}${unit}`;
  const dayOf = (t) => { const { date } = localParts(t, plan.place.tz); return date === ctx.days[0] ? 'Today' : weekday(date); };
  const errands = new Map(plan.errands.map((e) => [e.id, e]));
  const cold = moves.filter((m) => inColdWindow(localParts(m.to, plan.place.tz).date, plan)).length;
  const lines = moves.map((m) => h('li', {},
    h('span', { class: 'row-name' }, `${dayOf(m.to)}: ${errands.get(m.id).name}`),
    h('span', { class: 'shift' }, at(m.from, m.before), h('span', { class: 'sr' }, ' moves to '),
      h('span', { 'aria-hidden': 'true' }, ' → '), h('strong', {}, at(m.to, m.after)))));
  const kept = week.onlyOne || week.done || !week.stay.length ? null
    : h('p', {}, `Already at a good hour, or no better one free: ${week.stay.map((id) => errands.get(id).short.toLowerCase()).join(', ')}.`);
  return h('section', { class: 'week result' },
    heading(week.done ? 'Moved to milder hours' : week.onlyOne ? 'One change, biggest gain' : 'Milder hours, same day'),
    week.onlyOne ? h('p', {}, 'This gives the biggest rise in the lowest “feels like” temperature during an errand. All other times stay fixed.') : null,
    !week.done && (week.onlyOne || moves.length > 1)
      ? h('button', { type: 'button', onclick: () => actions.findWeek(!week.onlyOne) },
        week.onlyOne ? 'Compare all changes' : 'If I can move only one') : null,
    h('ul', { class: 'shifts' }, lines),
    kept,
    cold ? h('p', {}, h('strong', {}, `${cold} of these ${cold === 1 ? 'is' : 'are'} still on a cold day.`), ' Can it wait, or can someone else do it?') : null,
    h('p', { class: 'help' }, 'Temperatures are “feels like”. Milder is not the same as warm, so get ready for cold.'),
    week.done
      ? h('button', { type: 'button', 'data-focus': 'undo-week', onclick: actions.undoWeek }, 'Undo')
      : h('div', { class: 'buttons' },
        h('button', { type: 'button', class: 'primary', 'data-focus': 'apply-week', onclick: actions.applyWeek }, moves.length === 1 ? 'Move it' : `Move all ${moves.length}`),
        h('button', { type: 'button', 'data-focus': 'drop-week', onclick: actions.dropWeek }, 'Keep my times')));
}

export function renderPanel(ctx, actions) {
  const errand = ctx.plan.errands.find((e) => e.id === ctx.selected);
  return h('aside', { class: 'panel', id: 'panel', 'aria-label': errand ? errand.name : 'Errands' },
    errand ? detail(ctx, errand, actions) : errandList(ctx, actions));
}

/** On narrow screens, a bar that stays in reach while an errand is picked. */
export function renderDock(ctx, actions) {
  const errand = ctx.plan.errands.find((e) => e.id === ctx.selected);
  if (!errand) return null;
  const info = describeErrand(ctx, errand);
  return h('div', { class: 'dock', role: 'region', 'aria-label': 'Picked errand' },
    h('p', {}, h('strong', {}, errand.short), ` ${[`${weekday(info.date)} ${hourLabel(info.hour)}`, info.temp].filter(Boolean).join(', ')}. Tap an hour to move it.`),
    h('div', { class: 'buttons' },
      h('button', { type: 'button', class: 'primary', 'data-focus': 'dock-more', onclick: actions.showPanel }, info.cold ? 'Cold day: options' : 'What to do'),
      h('button', { type: 'button', 'data-focus': 'dock-done', onclick: () => actions.select(null) }, 'Done')));
}
