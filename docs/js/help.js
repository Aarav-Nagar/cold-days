// The one list of warning signs, drawn the same way on screen, on the fridge card and on the summary.
import { SIGNS, SIGN_GROUPS, DO_NOT_GUESS, sourcesFor } from './content.js';
import { h, claim } from './dom.js';
import { SOURCES } from './sources.js';

export const sourceLine = (group) =>
  h('p', { class: 'srcline' }, 'Sources: ', sourcesFor(group).flatMap((key, i) => [
    i ? ', ' : '',
    h('a', { href: SOURCES[key].url, target: '_blank', rel: 'noopener' }, SOURCES[key].short),
  ]));

export function helpGroups() {
  return Object.entries(SIGN_GROUPS).map(([group, { title }]) =>
    h('section', { class: `signgroup ${group}` },
      h('h3', {}, title),
      h('ul', { class: 'signs' }, SIGNS.filter((s) => s.group === group).map((s) => h('li', {}, s.label))),
      group === 'emergency' ? h('p', { class: 'guess' }, h('strong', {}, DO_NOT_GUESS)) : null,
      sourceLine(group)));
}

export const reactionNote = () => h('ul', { class: 'tips' }, claim('anyTime'));
