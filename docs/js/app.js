// State and the actions that change it. Views are redrawn from the state.
import { addDays, dateRange, localParts, epochForLocal, sampleForecast, HOUR } from './core.js';
import { exampleState, exampleDiary, makeErrand, mildestFor, milderWeek, CHICAGO } from './plan.js';
import * as store from './store.js';
import { loadForecast } from './weather.js';
import { weekday, hourLabel } from './dom.js';
import { describeErrand, changeText, isOutdoors } from './chart.js';
import { renderPlan } from './planview.js';
import { renderHouse, renderDiary, renderPrint, fridgeCard, planSheet, summarySheet } from './views.js';

const views = ['plan', 'house', 'diary', 'print'];
const ctx = {
  plan: store.loadPlan(),
  prefs: store.loadPrefs(),
  diary: store.loadDiary(),
  forecast: { status: 'loading', hours: [] },
  selected: null,
  suggestion: null,
  week: null, // the proposed milder hours, or the ones just used
  showNight: false,
  showNumbers: false,
  draft: null,
  get ownPlan() { return store.savedPlan(); },
  get examplePlan() { return this.plan.isExample ? this.plan : exampleState(store.todayIn(CHICAGO.tz)); },
  // Made-up entries show only to someone with no plan and no entries of their own.
  get exampleEntries() { return this.diary.length || this.undo || store.savedPlan() ? null : exampleDiary(this.examplePlan); },
  get hasSaved() { return this.plan.isExample && store.savedPlan() !== null; },
  get now() { return Date.now() / 1000; },
  get days() { return dateRange(store.todayIn(this.plan.place.tz), 7); },
};

const $ = (selector) => document.querySelector(selector);
let toastTimer;
let drawnErrand = null;
// Short messages are read aloud and shown, so sighted and screen reader users get the same news.
const announce = (text, { quiet = false } = {}) => {
  $('#live').classList.toggle('sr', quiet);
  $('#live').textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('#live').textContent = ''; }, 6000);
};
const current = () => {
  const name = location.hash.slice(1);
  return views.includes(name) ? name : 'plan';
};

function render() {
  const focusKey = document.activeElement?.dataset?.focus;
  const view = current();
  for (const name of views) $(`#view-${name}`).hidden = name !== view;
  for (const link of document.querySelectorAll('.top nav a')) {
    if (link.hash === `#${view}`) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  for (const button of document.querySelectorAll('[data-unit]')) {
    button.setAttribute('aria-pressed', String(button.dataset.unit === ctx.prefs.unit));
  }
  const root = $(`#view-${view}`);
  // The side panel is rebuilt on each draw. Keep its place while the same errand is open.
  const panelAt = ctx.selected === drawnErrand ? $('#panel')?.scrollTop : 0;
  drawnErrand = ctx.selected;
  if (view === 'plan') renderPlan(root, ctx, actions);
  if (view === 'house') renderHouse(root);
  if (view === 'diary') renderDiary(root, ctx, actions);
  if (view === 'print') renderPrint(root, ctx, actions);
  if (focusKey) root.querySelector(`[data-focus="${focusKey}"]`)?.focus({ preventScroll: true });
  if (view === 'plan' && panelAt) $('#panel').scrollTop = panelAt;
}

const update = (changes) => {
  // A proposal, and its undo, only fit the errands they were made for.
  ctx.week = null;
  Object.assign(ctx.plan, changes);
  store.savePlan(ctx.plan);
};
const errandById = (id) => ctx.plan.errands.find((e) => e.id === id);
const replaceErrand = (id, changes) => update({ errands: ctx.plan.errands.map((e) => (e.id === id ? { ...e, ...changes } : e)) });

let request = 0;
async function reload() {
  const mine = ++request;
  ctx.forecast = { status: 'loading', hours: [] };
  ctx.suggestion = null;
  ctx.week = null;
  render();
  const { place } = ctx.plan;
  try {
    const data = await loadForecast(place);
    if (mine !== request) return;
    if (data.tz !== place.tz) Object.assign(ctx.plan, store.movePlace(ctx.plan, { ...place, tz: data.tz }));
    ctx.forecast = { status: 'live', hours: data.hours };
  } catch {
    if (mine !== request) return;
    ctx.forecast = { status: 'sample', hours: sampleForecast(place.tz, ctx.days[0]).hours };
  }
  render();
}

const actions = {
  reload,
  select(id, reveal) {
    ctx.selected = id === ctx.selected && !reveal ? null : id;
    ctx.suggestion = null;
    render();
    const errand = errandById(ctx.selected);
    // The screen already shows what is picked, so this is for screen readers only.
    if (errand) announce(`${errand.name} picked. Use the arrow keys or tap an hour to move it.`, { quiet: true });
    if (reveal && errand) actions.showPanel();
  },
  showPanel() {
    const panel = $('#panel');
    panel.scrollIntoView({ block: 'start' });
    panel.querySelector('h2')?.focus({ preventScroll: true });
  },
  move(id, date, hour) {
    const errand = errandById(id);
    const start = epochForLocal(date, hour, ctx.plan.place.tz);
    if (start === null) { announce('That hour does not exist on this day, because the clock changes.'); return; }
    if (start + HOUR <= ctx.now) { announce('That hour has passed.'); return; }
    const before = describeErrand(ctx, errand);
    replaceErrand(id, { start });
    ctx.selected = id;
    render();
    // Show the new day and time at the top of the panel.
    $('#panel').scrollTop = 0;
    const info = describeErrand(ctx, errandById(id));
    const change = changeText(ctx, before, info);
    announce(`${errand.name} moved to ${weekday(date)} ${hourLabel(hour)}${change ? `: ${change}` : ''}${info.cold ? ', one of your cold days' : ''}.`);
  },
  nudge(id, dayStep, hourStep) {
    const { date, hour } = localParts(errandById(id).start, ctx.plan.place.tz);
    const nextDate = addDays(date, dayStep);
    let nextHour = hour + hourStep;
    if (!ctx.days.includes(nextDate)) return;
    // Step over an hour that the clock skips.
    if (hourStep && nextHour >= 0 && nextHour <= 23 && epochForLocal(nextDate, nextHour, ctx.plan.place.tz) === null) nextHour += hourStep;
    if (nextHour < 0 || nextHour > 23) return;
    actions.move(id, nextDate, nextHour);
    const button = document.querySelector(`[data-focus="errand-${id}"]`);
    button?.focus({ preventScroll: true });
    button?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  },
  find(id, scope) {
    const errand = errandById(id);
    const found = mildestFor(errand, ctx.forecast.hours, { tz: ctx.plan.place.tz, days: ctx.days, now: ctx.now, scope, plan: ctx.plan });
    ctx.suggestion = { id, scope, ...found };
    render();
    $('#panel .result')?.scrollIntoView({ block: 'nearest' });
  },
  findWeek(onlyOne = false) {
    ctx.week = milderWeek(ctx.plan.errands, ctx.forecast.hours, { tz: ctx.plan.place.tz, days: ctx.days, now: ctx.now, onlyOne });
    ctx.week.onlyOne = onlyOne;
    render();
    const title = $('#panel .week h3');
    title.focus({ preventScroll: true });
    title.scrollIntoView({ block: 'nearest' });
  },
  dropWeek() {
    ctx.week = null;
    render();
    $('[data-focus="find-week"]')?.focus({ preventScroll: true });
  },
  applyWeek() {
    const { moves } = ctx.week;
    if (moves.some((m) => m.from < ctx.now || m.to < ctx.now)) {
      actions.findWeek(ctx.week.onlyOne);
      announce('Some of those hours have passed, so here is a new list.');
      return;
    }
    const to = new Map(moves.map((m) => [m.id, m.to]));
    update({ errands: ctx.plan.errands.map((e) => (to.has(e.id) ? { ...e, start: to.get(e.id) } : e)) });
    ctx.week = { moves, done: true };
    render();
    $('[data-focus="undo-week"]').focus({ preventScroll: true });
    announce(`${moves.length} ${moves.length === 1 ? 'errand' : 'errands'} moved.`);
  },
  undoWeek() {
    const from = new Map(ctx.week.moves.map((m) => [m.id, m.from]));
    update({ errands: ctx.plan.errands.map((e) => (from.has(e.id) ? { ...e, start: from.get(e.id) } : e)) });
    render();
    $('[data-focus="find-week"]')?.focus({ preventScroll: true });
    announce('Your errands are back where they were.');
  },
  window(id, from, to) {
    replaceErrand(id, { from: Math.min(from, to - 1), to: Math.max(to, from + 1) });
    ctx.suggestion = null;
    render();
  },
  hand(id) {
    replaceErrand(id, { handedOff: !errandById(id).handedOff });
    render();
  },
  remove(id) {
    update({ errands: ctx.plan.errands.filter((e) => e.id !== id) });
    ctx.selected = null;
    render();
    announce('Errand removed.');
  },
  add(preset, date, hour) {
    const errand = makeErrand(`e${Date.now().toString(36)}`, preset, date, hour, ctx.plan.place.tz);
    if (errand.start === null || errand.start + HOUR <= ctx.now) { announce('Pick a time that has not passed.'); return; }
    update({ errands: [...ctx.plan.errands, errand] });
    ctx.selected = errand.id;
    render();
    announce(`${errand.name} added.`);
    document.querySelector(`[data-focus="errand-${errand.id}"]`)?.scrollIntoView({ block: 'center', inline: 'nearest' });
  },
  setWindow(days) {
    update({ windowDays: Math.min(Math.max(days, 0), 21) });
    ctx.suggestion = null;
    render();
    announce(`Cold days: infusion day and ${ctx.plan.windowDays} days after.`, { quiet: true });
  },
  toggleNumbers() {
    ctx.showNumbers = !ctx.showNumbers;
    render();
  },
  toggleNight() {
    ctx.showNight = !ctx.showNight;
    render();
  },
  openSetup() {
    const p = ctx.plan;
    ctx.draft = {
      infusionDate: p.isExample ? '' : p.infusionDate,
      cycleDays: p.cycleDays, windowDays: p.windowDays,
      // A new plan has no place until one is picked, so nobody gets another city's weather by accident.
      place: p.isExample ? null : p.place,
    };
    render();
    $('.setup')?.scrollIntoView({ block: 'start' });
    $('.setup input')?.focus({ preventScroll: true });
  },
  closeSetup() {
    ctx.draft = null;
    render();
  },
  saveSetup() {
    const { place, ...dates } = ctx.draft;
    const moved = place.lat !== ctx.plan.place.lat || place.lon !== ctx.plan.place.lon;
    if (ctx.plan.isExample) ctx.plan = store.ownPlan(ctx.plan);
    Object.assign(ctx.plan, dates);
    if (moved) ctx.plan = store.movePlace(ctx.plan, place);
    ctx.draft = null;
    ctx.selected = null;
    store.savePlan(ctx.plan);
    if (moved) reload(); else render();
    announce('Chart updated.');
  },
  showExample() {
    ctx.plan = exampleState(store.todayIn(CHICAGO.tz));
    ctx.selected = null;
    ctx.draft = null;
    reload();
  },
  restore() {
    ctx.plan = store.loadPlan();
    ctx.selected = null;
    ctx.draft = null;
    reload();
  },
  addEntry(entry) {
    ctx.diary = [...ctx.diary, { id: `d${Date.now().toString(36)}`, ...entry }];
    store.saveDiary(ctx.diary);
    ctx.lastSaved = entry.symptoms;
    ctx.undo = null;
    render();
    announce('Saved to your diary.');
    scrollTo(0, 0);
  },
  deleteEntry(id) {
    ctx.undo = ctx.diary.find((e) => e.id === id);
    ctx.diary = ctx.diary.filter((e) => e.id !== id);
    store.saveDiary(ctx.diary);
    render();
  },
  undoDelete() {
    ctx.diary = [...ctx.diary, ctx.undo];
    ctx.undo = null;
    store.saveDiary(ctx.diary);
    render();
  },
  setPhone(phone) {
    ctx.prefs.phone = phone.slice(0, 40);
    store.savePrefs(ctx.prefs);
    if (current() === 'print') render();
  },
  forget() {
    if (!ctx.confirmForget) { ctx.confirmForget = true; render(); return; }
    store.forgetEverything();
    location.hash = '';
    location.reload();
  },
  print(kind) {
    fillPrintArea(kind);
    window.print();
  },
};

function fillPrintArea(kind) {
  const sheet = { card: fridgeCard, plan: planSheet, summary: summarySheet }[kind](ctx);
  $('#print-area').replaceChildren(sheet);
}

// The browser's own Print command gets the page that matches the open view.
addEventListener('beforeprint', () => {
  if (!$('#print-area').firstChild) fillPrintArea({ diary: 'summary', print: 'card' }[current()] ?? 'plan');
});
addEventListener('afterprint', () => $('#print-area').replaceChildren());

for (const button of document.querySelectorAll('[data-unit]')) {
  button.addEventListener('click', () => {
    ctx.prefs.unit = button.dataset.unit;
    store.savePrefs(ctx.prefs);
    render();
  });
}
addEventListener('hashchange', () => {
  ctx.confirmForget = false;
  ctx.lastSaved = null;
  announce('');
  render();
  scrollTo(0, 0);
});

reload();
