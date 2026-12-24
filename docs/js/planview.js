// The first screen: who the plan is for, the settings, the chart and the side panel.
import { isValidDate, treatmentDay, addDays } from './core.js';
import { helpGroups, reactionNote } from './help.js';
import { h, claim, claimList, monthDay, longDate } from './dom.js';
import { renderChart, isOutdoors } from './chart.js';
import { SOURCES } from './sources.js';
import { renderPanel, renderDock } from './panel.js';
import { searchPlaces } from './weather.js';

export function urgentBlock() {
  return h('div', { class: 'urgent-list' }, helpGroups(), reactionNote());
}

function setupForm(ctx, actions) {
  const { plan } = ctx;
  const draft = ctx.draft;
  const date = h('input', { type: 'date', name: 'infusion', value: draft.infusionDate, 'data-focus': 'infusion', required: true });
  const cycle = h('input', { type: 'number', name: 'cycle', min: 7, max: 42, value: draft.cycleDays, inputmode: 'numeric', 'data-focus': 'cycle' });
  const windowDays = h('input', { type: 'number', name: 'window', min: 0, max: 21, value: draft.windowDays, inputmode: 'numeric', 'data-focus': 'window' });
  const search = h('input', { type: 'search', name: 'place', autocomplete: 'off', placeholder: 'City name…', 'data-focus': 'place' });
  const results = h('ul', { class: 'places', 'aria-live': 'polite' });
  const chosen = h('p', {}, 'Place: ', h('strong', {}, draft.place?.name ?? 'not chosen yet'));
  const error = h('p', { class: 'error', role: 'alert' });
  const keep = () => Object.assign(draft, { infusionDate: date.value, cycleDays: Number(cycle.value), windowDays: Number(windowDays.value) });
  [date, cycle, windowDays].forEach((input) => input.addEventListener('input', keep));

  async function find() {
    const text = search.value.trim();
    if (text.length < 2) { results.replaceChildren(h('li', {}, 'Type at least 2 letters.')); return; }
    results.replaceChildren(h('li', {}, 'Searching…'));
    try {
      const found = await searchPlaces(text);
      results.replaceChildren(...(found.length
        ? found.map((place) => h('li', {}, h('button', { type: 'button', onclick: () => {
          draft.place = place;
          chosen.replaceChildren('Place: ', h('strong', {}, place.name));
          results.replaceChildren();
        } }, place.name)))
        : [h('li', {}, 'No place found. Check the spelling.')]));
    } catch {
      results.replaceChildren(h('li', {}, 'Search did not work. Check your connection and try again.'));
    }
  }
  search.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); find(); } });

  return h('form', { class: 'setup', novalidate: true, onsubmit: (event) => {
    event.preventDefault();
    keep();
    if (!isValidDate(draft.infusionDate)) { error.textContent = 'Pick the date of your infusion.'; date.focus(); return; }
    if (!(draft.cycleDays >= 7 && draft.cycleDays <= 42)) { error.textContent = 'Days between infusions must be from 7 to 42.'; cycle.focus(); return; }
    if (!(draft.windowDays >= 0 && draft.windowDays <= 21)) { error.textContent = 'Cold days must be from 0 to 21.'; windowDays.focus(); return; }
    if (!draft.place) { error.textContent = 'Search for your city and pick it from the list.'; search.focus(); return; }
    actions.saveSetup();
  } },
    h('h2', {}, plan.isExample ? 'Your own plan' : 'Dates and place'),
    h('label', {}, 'Date of your most recent infusion (if you have not had one yet, your first)', date),
    h('label', {}, 'Days from one infusion to the next', cycle),
    h('label', {}, 'Cold days after each infusion (use what your care team told you)', windowDays),
    h('p', { class: 'help' }, 'Infusion day is day 0. With 5 here, the chart marks day 0 through day 5.'),
    h('ul', { class: 'tips' }, claim('windowFive'), claim('windowSeveral')),
    chosen,
    h('label', {}, 'Search for your city', search),
    h('button', { type: 'button', onclick: find }, 'Search'),
    results,
    error,
    h('div', { class: 'buttons' },
      h('button', { type: 'submit', class: 'primary' }, 'Show my chart'),
      h('button', { type: 'button', onclick: actions.closeSetup }, 'Cancel')));
}

function forecastLine(ctx, actions) {
  const { forecast } = ctx;
  if (forecast.status === 'loading') return h('p', { class: 'status', role: 'status' }, 'Loading the forecast…');
  if (forecast.status === 'sample') {
    return h('div', { class: 'status sample', role: 'status' },
      h('p', {}, h('strong', {}, 'Sample forecast, not real weather.'), ' The forecast service could not be reached.'),
      h('button', { type: 'button', 'data-focus': 'retry', onclick: actions.reload }, 'Try again'));
  }
  return h('p', { class: 'status', role: 'status' }, h('span', { class: 'long' }, `Forecast for ${ctx.plan.place.name.split(',')[0]}. `),
    h('a', { href: 'https://open-meteo.com/' }, 'Weather data by Open-Meteo.com'));
}

/** The number of cold days, where it can be seen and changed without opening setup. */
function windowControl(ctx, actions) {
  const n = ctx.plan.windowDays;
  const step = (delta, label, sign) => h('button', {
    type: 'button', 'aria-label': label, 'data-focus': `window${delta}`, onclick: () => actions.setWindow(n + delta),
  }, sign);
  return h('div', { class: 'window', role: 'group', 'aria-label': 'Cold days after each infusion' },
    h('div', { class: 'stepper' },
      h('span', { class: 'window-label' }, 'Avoid cold', h('span', { class: 'long' }, ' after infusion')),
      step(-1, 'One cold day fewer', '−'),
      h('output', { 'aria-live': 'polite' }, `${n} ${n === 1 ? 'day' : 'days'}`),
      step(1, 'One cold day more', '+')),
    h('p', {}, 'Use the number your care team gave you. ',
      h('a', { href: SOURCES.medline.url, target: '_blank', rel: 'noopener' }, 'MedlinePlus'),
      ' says five days; page last reviewed 2010.'));
}

function intro(ctx, actions) {
  const { plan } = ctx;
  const today = ctx.days[0];
  const t = treatmentDay(today, plan);
  let sentence;
  if (!t) sentence = `First infusion is ${longDate(plan.infusionDate)}.`;
  else {
    const next = addDays(t.infusion, plan.cycleDays);
    sentence = `${t.day === 0 ? 'Infusion is today' : `Today is day ${t.day} after the ${monthDay(t.infusion)} infusion`}. Next one expected ${monthDay(next)}.`;
  }
  return h('div', { class: 'intro' },
    plan.isExample
      ? h('div', { class: 'who' },
        h('p', {}, h('strong', {}, 'Example: Rosa, a made-up person'), h('span', { class: 'long' }, ` in Chicago. ${sentence}`)),
        ctx.hasSaved
          ? h('button', { type: 'button', class: 'primary', 'data-focus': 'own', onclick: actions.restore }, 'Back to my plan')
          : h('button', { type: 'button', class: 'primary', 'data-focus': 'own', onclick: actions.openSetup }, 'Use my own dates'))
      : h('div', { class: 'who' },
        h('p', {}, h('strong', {}, `${plan.place.name.split(',')[0]}.`), ` ${sentence}`),
        h('button', { type: 'button', 'data-focus': 'own', onclick: actions.openSetup }, 'Change dates or place')),
    windowControl(ctx, actions),
    h('details', { class: 'gethelp', open: ctx.helpOpen, ontoggle: (e) => { ctx.helpOpen = e.target.open; } },
      h('summary', { 'data-focus': 'help' }, h('strong', {}, 'Warning signs:'), ' when to call 911'),
      urgentBlock()));
}

function keyLine(ctx) {
  const errand = ctx.plan.errands.find((e) => e.id === ctx.selected);
  if (errand && isOutdoors(errand)) {
    return h('p', { class: 'key' }, h('span', { class: 'ring' }), ` Mildest hour each day for ${errand.short.toLowerCase()}. `,
      h('span', { class: 'ring dashed' }), ' Dashed on cold days. ', h('span', { class: 'ring strong' }), ' Mildest outside them.');
  }
  return h('p', { class: 'key' }, 'Colour is the “feels like” temperature, bluer is colder. Each day shows its high and low. ',
    h('span', { class: 'swatch' }), ' Yellow: avoid cold.');
}

export function renderPlan(root, ctx, actions) {
  const scroller = root.querySelector('.chart-scroll');
  const scroll = scroller ? [scroller.scrollLeft, scroller.scrollTop] : [0, 0];
  const { wrap, paint } = renderChart(ctx, actions);
  const chart = h('div', { class: 'chart-scroll' }, wrap);

  root.replaceChildren(...[
    intro(ctx, actions),
    ctx.draft ? setupForm(ctx, actions) : null,
    h('div', { class: 'board' },
      h('section', { class: 'chart-col', 'aria-labelledby': 'chart-title' },
        h('div', { class: 'chart-head' },
          h('h2', { id: 'chart-title' }, 'Your next 7 days'),
          forecastLine(ctx, actions)),
        keyLine(ctx),
        chart,
        h('div', { class: 'under' },
          h('button', { type: 'button', 'data-focus': 'numbers', 'aria-pressed': ctx.showNumbers ? 'true' : 'false', onclick: actions.toggleNumbers }, 'Show all numbers'),
          h('button', { type: 'button', 'data-focus': 'night', 'aria-pressed': ctx.showNight ? 'true' : 'false', onclick: actions.toggleNight },
            ctx.showNight ? 'Hide night hours' : 'Show night hours'),
          !ctx.plan.isExample ? h('button', { type: 'button', class: 'quiet', 'data-focus': 'example', onclick: actions.showExample }, 'See the example again') : null),
        h('details', { class: 'why' },
          h('summary', {}, 'Where the cold days come from'),
          h('p', {}, 'Sources and care teams differ. Follow what your own team told you.'),
          claimList(['what', 'timing', 'windowFive', 'windowSeveral', 'lasting']))),
      renderPanel(ctx, actions)),
    renderDock(ctx, actions),
  ].filter(Boolean));

  paint();
  chart.scrollLeft = scroll[0];
  chart.scrollTop = scroll[1];
}
