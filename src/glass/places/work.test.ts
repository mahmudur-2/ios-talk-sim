// Make and Think, filled: what stands in which part, the sentence under a name, and an hour that is ahead. Made-up data only.
//   node --test src/glass/places/work.test.ts
/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import { thingsOf } from '../../shell/held.ts';
import { DRAWING, THINGS } from '../../talk/held-stub.ts';
import { drawnOf, hourOf, madeOf, same, thoughtOf, underOf, whenOf, wordsOf } from './work.ts';

const ids = (xs: readonly { id: string }[]) => xs.map((x) => x.id).join(' '), all = thingsOf(THINGS);
const make = (id: string, more: object) => ({ ...THINGS.find((x) => x.id === 'H2')!, id, ...more });

test('Make: what she is on stands first, then what waits for his yes, the pages as their pictures, and what else she did', () => {
  const { alive, pages, rest } = madeOf(all);
  assert.deepEqual([ids(alive), ids(pages), ids(rest)], ['H6', 'H4', 'H3 H2'], 'the newest first in each, and nothing that lives in Think');
  const more = madeOf(thingsOf([...THINGS, make('H8', { stands: 'now', steps: ['Reading the old sign.'] }), make('H9', { stands: 'failed', result: { says: 'The sign is not in that folder.' } })]));
  assert.deepEqual([ids(more.alive), ids(more.rest)], ['H8 H6', 'H3 H2 H9']);
  assert.deepEqual(madeOf([]), { alive: [], pages: [], rest: [] });
});

test('Think: what she is on, what is ahead, what she found out. An hour that has come is not ahead, and what did not work is no finding', () => {
  const now = Date.UTC(2027, 0, 2, 20), ring = (id: string, at: number) => ({ id, at, title: 'Her', body: 'Turn the kiln off' });
  const { on, ahead, found } = thoughtOf(all, [ring('P1', now - 60_000), ring('P2', now), ring('P3', now + 1)], now);
  assert.deepEqual([ids(on), ids(ahead), ids(found)], ['H7', 'P3', 'H1']);
  assert.deepEqual(thoughtOf([], [], now), { on: [], ahead: [], found: [] });
});

test('what she draws is new once, and only what she drew since this talk began: nothing old that comes with a new line, or slides into her list', () => {
  const T0 = 1_800_000_000_000, drew = (id: string, at?: number, more: object = {}) => ({ ...DRAWING, id, ...(at ? { at } : {}), ...more }), look = (things: readonly unknown[], knew: readonly string[] = [], since = T0) => drawnOf(thingsOf([...things, ...THINGS]), knew, since).fresh;
  assert.equal(look([drew('S1', T0 + 9_000)]), 'S1');
  assert.deepEqual(drawnOf(thingsOf([drew('S1', T0 + 9_000), ...THINGS]), ['S0'], T0).knows, ['S0', 'S1']);
  assert.equal(look([drew('S1', T0 + 9_000)], ['S1']), undefined, 'her next list has it too');
  assert.equal(look([drew('S1', T0 - 3_600_000)]), undefined, 'an hour old: it came with the line');
  assert.equal(look([drew('S1', T0 - 4_000)]), 'S1', 'he asked, and pressed again');
  assert.equal(look([drew('S1', T0 + 9_000)], [], 0), undefined, 'no talk is open');
  assert.equal(look([drew('S1')]), undefined, 'her side does not say when');
  assert.equal(look([drew('S1', T0 + 9_000, { stands: 'now' })]), undefined, 'she is still at it');
  assert.equal(look([drew('S1', T0 + 9_000, { kind: 'plain', body: { text: 'How a kiln cools' }, picture: undefined })]), 'S1', 'its picture did not work out: its page is there');
  assert.equal(look([drew('S1', T0 + 9_000, { kind: 'answer', body: { text: 'Kiln 3, cone 10', copies: true }, picture: undefined, open: undefined })]), 'S1', 'a text that he asked for, to copy it');
  assert.equal(look([drew('S2', T0 + 20_000), drew('S1', T0 + 9_000)], ['S1']), 'S2');
});

test('under a name stands one sentence: the last step, the words that changed, why it did not work, that he took it back, or hers; never the name again', () => {
  const under = (id: string) => underOf(all.find((x) => x.id === id)!), one = (x: object) => underOf(thingsOf([x])[0]);
  assert.equal(under('H7'), 'Counting which of the open points are really done.');
  assert.equal(under('H6'), 'Febuary classes → February classes');
  assert.equal(under('H3'), 'Taken back.');
  assert.equal(under('H5'), 'The booking part is not in that folder, so there was nothing to look at.');
  assert.equal(under('H1'), 'You fired eleven times at the day rate; at night it would have been 140 dollars less.');
  const long = make('H8', { body: { before: { words: ['Open Tuesday to Saturday from 9 AM to 6 PM'] }, after: { words: ['Open Tuesday to Saturday from 10 AM to 6 PM'] } } });
  assert.equal(wordsOf(thingsOf([long])[0]), null, 'more than a few words: her sentence says it');
  assert.equal(one(long), 'The front page said 9 AM in two places, it says 10 AM now.');
  assert.equal(one(make('H8', { kind: 'plain', body: { text: '' }, title: 'The sign for the window', line: 'The sign for the window.' })), '');
  assert.deepEqual([same('Counting the points.', 'counting the points …'), same('Counting the points.', 'Reading the shop.')], [true, false], 'the list on Home asks the same');
  const page = all.find((x) => x.id === 'H4')!;
  assert.deepEqual([whenOf(page), whenOf({ ...page, answers: [{ id: 'back', words: 'Put it back' }], result: { says: 'It’s off your desktop.' } })], ['6:03 AM', 'It’s off your desktop.']);
});

test('an hour that is ahead, as people say it, on the clock of US Eastern', () => {
  const at = (month: number, day: number, hour: number, minute = 0, year = 2027) => Date.UTC(year, month - 1, day, hour + 5, minute), now = at(1, 2, 15);       // Saturday, January 2, 3:00 PM
  assert.equal(hourOf(at(1, 2, 17), now), '5:00 PM');
  assert.equal(hourOf(at(1, 3, 0, 30), now), 'Tomorrow, 12:30 AM');
  assert.equal(hourOf(at(1, 3, 9), now), 'Tomorrow, 9:00 AM');
  assert.equal(hourOf(at(1, 4, 18), now), 'Monday, 6:00 PM');
  assert.equal(hourOf(at(1, 8, 18), now), 'Friday, 6:00 PM');
  assert.equal(hourOf(at(1, 9, 9), now), 'January 9, 9:00 AM', 'the same day of the week is never said alone');
  assert.equal(hourOf(at(1, 2, 9, 0, 2028), now), 'January 2, 9:00 AM');
  assert.equal(hourOf(at(3, 14, 9) - 3_600_000, at(3, 13, 23, 30)), 'Tomorrow, 9:00 AM', 'the night before the clocks go forward');
  assert.equal(hourOf(at(11, 7, 9), at(11, 6, 23, 30) - 3_600_000), 'Tomorrow, 9:00 AM', 'and the night before they go back');
});
