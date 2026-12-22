// Around the house, the symptom diary and the printed pages.
import { addDays, localParts, treatmentDay, inColdWindow, formatTemp } from './core.js';
import { HOUSE, SIGNS, SIGN_GROUPS, TRIGGERS, STRENGTHS, DURATIONS, DO_NOT_GUESS, signLabel, urgencyOf } from './content.js';
import { helpGroups, sourceLine } from './help.js';
import { CLAIMS, SOURCES, READ_DATE } from './sources.js';
import { h, claimList, weekday, monthDay, longDate, hourLabel } from './dom.js';
import { describeErrand } from './chart.js';

export function renderHouse(root) {
  root.replaceChildren(
    h('h2', {}, 'A walk through the house'),
    h('p', { class: 'lead' }, 'Cold hides indoors too. Open a spot to see how to get ready.'),
    h('div', { class: 'rooms' }, HOUSE.map((spot, i) => h('details', { open: i === 0 },
      h('summary', {}, h('span', { class: 'room' }, spot.name), h('span', { class: 'coldwhat' }, spot.cold)),
      claimList(spot.claims),
      h('p', { class: 'ours' }, h('strong', {}, 'Our idea, not medical advice: '), spot.idea)))),
    h('p', { class: 'ours' }, 'The sources name car doors, mailboxes, steering wheels and “most metals”. Other objects listed here are our own examples.'));
}

const pad = (n) => String(n).padStart(2, '0');
const localInputValue = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const stamp = (value) => {
  const [date, time = '00:00'] = value.split('T');
  const [hour, minute] = time.split(':').map(Number);
  return `${weekday(date)} ${monthDay(date)}, ${hour % 12 || 12}:${pad(minute)} ${hour < 12 ? 'AM' : 'PM'}`;
};
const symptomNames = (ids) => ids.map(signLabel).join(', ');

export function phoneField(ctx, actions) {
  const input = h('input', { type: 'tel', autocomplete: 'off', name: 'careteam', value: ctx.prefs.phone, 'data-focus': 'phone', onchange: () => actions.setPhone(input.value) });
  return h('label', {}, 'Your care team’s phone number (kept in this browser, printed on the card)', input);
}

function alertBox(ids) {
  const level = urgencyOf(ids);
  if (!level) return null;
  const picked = SIGNS.filter((s) => s.group === level && ids.includes(s.id));
  return h('div', { class: `alert ${level}` },
    h('h3', {}, SIGN_GROUPS[level].title),
    h('ul', {}, picked.map((s) => h('li', {}, s.label))),
    level === 'emergency' ? h('p', {}, h('strong', {}, DO_NOT_GUESS), ' Do not stay here to fill in the diary.') : null,
    sourceLine(level));
}

export function renderDiary(root, ctx, actions) {
  const picked = new Set();
  const alert = h('div', { role: 'alert' });
  const symptomBox = (level) => h('fieldset', { class: `symptoms ${level}` },
    h('legend', {}, level === 'emergency' ? 'Emergency signs' : 'Call your care team'),
    SIGNS.filter((s) => s.group === level).map((s) => h('label', { class: 'check' },
      h('input', { type: 'checkbox', name: 'symptom', value: s.id, onchange: (e) => {
        if (e.target.checked) picked.add(s.id); else picked.delete(s.id);
        alert.replaceChildren(...[alertBox([...picked])].filter(Boolean));
        // Keep the warning next to what was just ticked.
        e.target.closest('fieldset').after(alert);
      } }), h('span', {}, s.label))));

  const when = h('input', { type: 'datetime-local', name: 'when', value: localInputValue(new Date()), required: true });
  const trigger = h('select', { name: 'trigger' }, TRIGGERS.map((t) => h('option', {}, t)));
  const strength = h('fieldset', { class: 'choices' }, h('legend', {}, 'How strong'),
    STRENGTHS.map((s, i) => h('label', { class: 'check' }, h('input', { type: 'radio', name: 'strength', value: s, checked: i === 0 }), h('span', {}, s))));
  const duration = h('select', { name: 'duration' }, DURATIONS.map((d) => h('option', {}, d)));
  const note = h('textarea', { name: 'note', rows: 3, maxlength: 200 });
  const error = h('p', { class: 'error', role: 'alert' });

  const form = h('form', { class: 'diary', onsubmit: (event) => {
    event.preventDefault();
    if (!picked.size) { error.textContent = 'Tick at least one thing you felt.'; return; }
    actions.addEntry({
      when: when.value || localInputValue(new Date()), trigger: trigger.value, symptoms: [...picked],
      strength: form.querySelector('input[name=strength]:checked').value, duration: duration.value, note: note.value.trim(),
    });
  } },
    h('p', { class: 'field-title' }, 'What did you feel?'),
    h('div', { class: 'symptom-groups' }, symptomBox('emergency'), symptomBox('call'), alert),
    h('label', {}, 'When', when),
    h('label', {}, 'What set it off', trigger),
    strength,
    h('label', {}, 'How long it lasted', duration),
    h('label', {}, 'Note (optional)', note),
    error,
    h('button', { type: 'submit', class: 'primary' }, 'Save to diary'));

  const example = ctx.exampleEntries;
  const entries = [...(example ?? ctx.diary)].sort((a, b) => b.when.localeCompare(a.when));
  root.replaceChildren(...[
    h('h2', {}, 'Symptom diary'),
    h('p', { class: 'lead' }, 'Note what happened, then bring a printed page to your care team. The diary is kept only in this browser. It is not sent to anyone, so your care team does not see it until you show it.'),
    ctx.lastSaved ? alertBox(ctx.lastSaved) : null,
    h('div', { class: 'two' }, form,
      h('div', {},
        h('h3', {}, example ? 'Example entries (made up)' : 'Saved entries'),
        example ? h('p', {}, 'These show what a diary could look like. They belong to Rosa, who is not a real person, and are not saved. Your first entry replaces them.') : null,
        ctx.undo ? h('p', { class: 'undo' }, 'Entry deleted. ', h('button', { type: 'button', 'data-focus': 'undo', onclick: actions.undoDelete }, 'Undo')) : null,
        entries.length
          ? h('ul', { class: 'entries' }, entries.map((e) => h('li', {},
            h('p', {}, e.madeUp ? h('span', { class: 'madeup' }, 'Made up') : null, h('strong', {}, stamp(e.when)), ` ${symptomNames(e.symptoms)}.`),
            h('p', {}, `${e.strength}. Lasted: ${e.duration}. Set off by: ${e.trigger}.`),
            e.note ? h('p', {}, e.note) : null,
            e.madeUp ? null : h('button', { type: 'button', class: 'quiet', 'aria-label': `Delete entry from ${stamp(e.when)}`, onclick: () => actions.deleteEntry(e.id) }, 'Delete'))))
          : h('p', {}, 'Nothing saved yet.'),
        phoneField(ctx, actions),
        h('button', { type: 'button', class: 'primary', 'data-focus': 'print-summary', onclick: () => actions.print('summary') }, example ? 'Print the example summary' : 'Print summary for care team'),
        h('button', { type: 'button', class: 'quiet', 'data-focus': 'forget', onclick: actions.forget },
          ctx.confirmForget ? 'Tap again to delete everything saved' : 'Delete everything saved'))),
  ].filter(Boolean));
}

/** Date ranges of the cold days that touch the next four weeks. */
export function coldRanges(plan, today, span = 28) {
  const ranges = [];
  for (let i = -21; i < span; i++) {
    const date = addDays(today, i);
    if (!inColdWindow(date, plan)) continue;
    const last = ranges.at(-1);
    if (last && addDays(last[1], 1) === date) last[1] = date;
    else ranges.push([date, date]);
  }
  return ranges.filter(([, end]) => end >= today);
}

function helpBox(ctx) {
  return h('div', { class: 'card-help' },
    helpGroups(),
    h('p', { class: 'phone' }, 'Care team phone: ', ctx.prefs.phone || '______________________'));
}

const printFoot = (ids, isExample) => {
  const sources = [...new Set(ids.map((id) => CLAIMS[id].source))].map((key) => SOURCES[key].short);
  return h('p', { class: 'fine' },
    'A planning aid, not medical advice. Your care team’s instructions come first. ',
    sources.length ? `Tips from: ${sources.join('; ')}. ` : '',
    `Pages read ${monthDay(READ_DATE)}, ${READ_DATE.slice(0, 4)}.`,
    isExample ? ' This is an example for a made-up person.' : '');
};

const windowNote = (plan) =>
  `Cold days counted: infusion day and the ${plan.windowDays} days after it. Use the number your care team gave you.`
  + (plan.windowDays === 5 ? ' Five is what MedlinePlus says, on a page last reviewed in 2010.' : '');

export function fridgeCard(ctx) {
  const ranges = coldRanges(ctx.plan, ctx.days[0]).slice(0, 2);
  const expected = ([start]) => treatmentDay(start, ctx.plan)?.expected;
  return h('article', { class: 'sheet card' },
    h('h2', {}, 'Cold days'),
    h('p', { class: 'ranges' }, ranges.length
      ? ranges.map((range) => {
        const [a, b] = range;
        return h('strong', {}, `${weekday(a)} ${monthDay(a)} to ${weekday(b)} ${monthDay(b)}${expected(range) ? ' (expected)' : ''}`);
      })
      : h('strong', {}, 'No cold days set in the next four weeks')),
    h('p', { class: 'fine' }, windowNote(ctx.plan), ranges.some(expected) ? ' Expected dates assume your treatment stays on schedule.' : ''),
    h('ul', { class: 'big' },
      h('li', {}, 'Gloves on before the fridge or freezer.'),
      h('li', {}, 'Warm or room-temperature drinks. No ice.'),
      h('li', {}, 'Nothing colder than room temperature to eat or drink.'),
      h('li', {}, 'Scarf over mouth and nose outside.'),
      h('li', {}, 'Gloves for car doors, mailboxes and other metal.')),
    helpBox(ctx),
    printFoot(['food', 'drinks', 'ice', 'fridge', 'cover', 'metal'], ctx.plan.isExample));
}

export function planSheet(ctx) {
  const tz = ctx.plan.place.tz;
  return h('article', { class: 'sheet' },
    h('h2', {}, 'Cold Days: the next 7 days'),
    h('p', {}, ctx.plan.place.name),
    ctx.forecast.status === 'sample' ? h('p', { class: 'samplemark' }, 'Sample forecast, not real weather.') : null,
    h('table', {},
      h('thead', {}, h('tr', {}, ['Day', 'Treatment', 'Errands'].map((t) => h('th', { scope: 'col' }, t)))),
      h('tbody', {}, ctx.days.map((date) => {
        const t = treatmentDay(date, ctx.plan);
        const errands = ctx.plan.errands.filter((e) => localParts(e.start, tz).date === date).sort((a, b) => a.start - b.start);
        return h('tr', {},
          h('th', { scope: 'row' }, `${weekday(date)} ${monthDay(date)}`),
          h('td', {}, t ? `Day ${t.day}${t.expected ? ' (expected cycle)' : ''}` : 'Before infusion', inColdWindow(date, ctx.plan) ? h('strong', {}, ' Avoid cold') : null),
          h('td', {}, errands.length ? h('ul', {}, errands.map((e) => {
            const info = describeErrand(ctx, e);
            return h('li', {}, `${hourLabel(info.hour)} ${e.name}${info.temp ? `: ${info.temp}` : ''}${e.handedOff ? ', someone else' : ''}`);
          })) : 'None'));
      }))),
    h('p', { class: 'fine' }, windowNote(ctx.plan), ' Weather data by Open-Meteo.com (CC BY 4.0).'),
    helpBox(ctx),
    printFoot([], ctx.plan.isExample));
}

/**
 * One page for the care team. A real diary prints with the person's own plan, never
 * with the example's dates; without a plan, treatment details are left out.
 */
export function summarySheet(ctx) {
  const example = ctx.exampleEntries;
  const plan = example ? ctx.examplePlan : ctx.ownPlan;
  // The example's entries reach back into the cycle before the one on screen.
  const dayPlan = example ? { ...plan, infusionDate: addDays(plan.infusionDate, -plan.cycleDays) } : plan;
  const all = [...(example ?? ctx.diary)].sort((a, b) => a.when.localeCompare(b.when));
  const shown = all.slice(-10);
  const rows = shown.map((e) => {
    const t = dayPlan ? treatmentDay(e.when.slice(0, 10), dayPlan) : null;
    return h('tr', {},
      h('th', { scope: 'row' }, stamp(e.when), t ? h('span', { class: 'dayno' }, `Day ${t.day}`) : null),
      h('td', {}, h('strong', {}, symptomNames(e.symptoms)), h('br'), `${e.strength}. Lasted: ${e.duration}. Set off by: ${e.trigger}.`),
      h('td', {}, e.note.slice(0, 120)));
  });
  // Spare rows to write in by hand.
  for (let i = rows.length; i < 7; i++) rows.push(h('tr', { class: 'blank' }, h('th', {}), h('td', {}), h('td', {})));
  return h('article', { class: shown.length > 6 ? 'sheet summary dense' : 'sheet summary' },
    h('h2', {}, 'Symptom summary for my care team'),
    example ? h('p', { class: 'samplemark' }, 'Example only. A made-up person and made-up entries.') : null,
    h('p', {}, 'Name: ______________________   Printed: ', `${monthDay(ctx.days[0])}, ${ctx.days[0].slice(0, 4)}`),
    plan ? h('p', {}, `Most recent infusion entered: ${monthDay(plan.infusionDate)}. Every ${plan.cycleDays} days. Cold days used: day 0 to day ${plan.windowDays}.`) : null,
    h('table', {},
      h('thead', {}, h('tr', {}, ['When', 'What I felt', 'Note'].map((t) => h('th', { scope: 'col' }, t)))),
      h('tbody', {}, rows)),
    all.length > shown.length ? h('p', {}, `${all.length - shown.length} older entries are not on this page.`) : null,
    h('div', { class: 'questions' }, h('p', {}, h('strong', {}, 'Questions for my care team')), h('div'), h('div'), h('div')),
    helpBox(ctx),
    printFoot([], Boolean(example)));
}

export function renderPrint(root, ctx, actions) {
  root.replaceChildren(
    h('h2', {}, 'Fridge card'),
    h('p', { class: 'lead' }, 'Print it and put it on the fridge door, where cold days matter most.'),
    phoneField(ctx, actions),
    h('div', { class: 'buttons' },
      h('button', { type: 'button', class: 'primary', 'data-focus': 'print-card', onclick: () => actions.print('card') }, 'Print fridge card'),
      h('button', { type: 'button', 'data-focus': 'print-plan', onclick: () => actions.print('plan') }, 'Print 7-day plan')),
    h('div', { class: 'preview' }, fridgeCard(ctx)));
}
