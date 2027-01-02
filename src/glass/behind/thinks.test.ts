// What stands under her name about who thinks for her (thinks.ts): the sentence, what cannot be taken and why, the quiet line, and his touches. Made-up data only.
//   node --test src/glass/behind/thinks.test.ts
/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import type { Mind } from '../../contract/things.ts';
import { THINKS } from '../../look/words.ts';
import type { Is, Thinks } from '../../shell/brain.ts';
import { other } from '../places/sentence.ts';
import { BRAIN, changeOf, herMinds } from './thinks.ts';

const NOW = Date.UTC(2027, 0, 2, 9, 50), HOUR = 3_600_000;                 // a Saturday, 4:50 AM where he lives
const T: Thinks = {
  now: { brain: 'opus', effort: 'low' }, usual: { brain: 'opus', effort: 'low' }, pick: null,
  brains: [{ id: 'opus', name: 'Opus', can: true }, { id: 'fable', name: 'Fable', can: false, why: 'used up', until: Date.UTC(2027, 0, 7, 19) }, { id: 'sonnet', name: 'Sonnet', can: true }, { id: 'own', name: 'Qwen', can: false, why: 'asleep' }],
  efforts: [{ id: 'low', name: 'low' }, { id: 'xhigh', name: 'extra' }],
};
const her = (t: Partial<Thinks> = {}, is: Is = '') => herMinds(undefined, { thinks: { ...T, ...t }, is }, NOW)[0];

test('one sentence under her name, with two words that he can change: the names are home\'s, in its order', () => {
  const x = her({ now: { brain: 'sonnet', effort: 'xhigh' } });
  assert.deepEqual([x.stands, x.name, x.caption, x.as?.id, x.as?.says, x.as?.choices], ['in', undefined, undefined, BRAIN, 'As [Sonnet], at [extra] effort.', [['Opus', 'Fable', 'Sonnet', 'Qwen'], ['low', 'extra']]]);
  assert.deepEqual(herMinds(undefined, { thinks: null, is: '' }), [{ id: 'herself', stands: 'in' }], 'before home has said it there is no sentence, and nothing is guessed');
  const all: Mind[] = [{ id: 'she', stands: 'rests' }, { id: 'other', name: 'Other', stands: 'in' }], both = herMinds(all, { thinks: T, is: '' }, NOW);
  assert.deepEqual([both.map((m) => [m.id, m.stands, !!m.as]), both[1]], [[['she', 'rests', true], ['other', 'in', false]], all[1]], 'the other names of her side stay as they are');
});

test('what cannot be taken now is named with its reason: an hour within a day, the day within a week, else the date; an hour that is over is no reason', () => {
  const off = (until?: number, why = 'used up') => her({ brains: [T.brains[0], { id: 'fable', name: 'Fable', can: false, ...(why ? { why } : {}), ...(until ? { until } : {}) }] }).as?.off;
  assert.deepEqual(her().as?.off, [['Fable', 'used up until Thursday'], ['Qwen', 'asleep']]);
  assert.deepEqual([off(NOW + 9 * HOUR), off(NOW + 23 * HOUR), off(NOW + 25 * HOUR), off(NOW + 143 * HOUR), off(NOW + 7 * 24 * HOUR), off(NOW - HOUR), off(), off(NOW + HOUR, ''), off(undefined, '')].map((x) => x![0][1]),
    ['used up until 1:50 PM', 'used up until 3:50 AM', 'used up until Sunday', 'used up until Friday', 'used up until January 9', 'used up', 'used up', 'until 5:50 AM', '']);
  const two = her({ brains: T.brains.slice(0, 2) }).as!;
  assert.equal(other(two, two.says, 0), null, 'of two words the other one is not taken by a touch where it cannot be taken: the row unfolds and says why');
  assert.equal(other({ ...two, off: [] }, two.says, 0), 'Fable');
});

test('the quiet line stands while his choice differs from the usual: for today, or until he changes it, with the way back; not where it is the usual one, nor where another thinks by home\'s own choice', () => {
  const line = (pick: Thinks['pick'], now = T.now) => her({ pick, now }).caption;
  assert.equal(line({ brain: 'sonnet', effort: 'low', stays: false }, { brain: 'sonnet', effort: 'low' }), 'For today. [Back to usual]');
  assert.equal(line({ brain: 'sonnet', effort: 'low', stays: true }, { brain: 'sonnet', effort: 'low' }), 'Until you change it. [Back to usual]');
  assert.equal(line({ effort: 'xhigh', stays: false }, { brain: 'opus', effort: 'xhigh' }), 'For today. [Back to usual]');
  assert.equal(line({ brain: 'opus', effort: 'low', stays: true }), undefined);
  assert.equal(line({ brain: 'opus', stays: true }), undefined);
  assert.equal(line(null, { brain: 'sonnet', effort: 'low' }), undefined);
  assert.equal(line({ brain: 'fable', effort: 'low', stays: false }), 'Fable · used up until Thursday.'.replaceAll(' ', '\u00a0') + ' [Back to usual]', 'the one he chose cannot think now: "for today" would be said of another');
});

test('on its way, and not gone through: the sentence says the old words and waits; then one short line says why, and the way back stays', () => {
  const on: Partial<Thinks> = { now: { brain: 'sonnet', effort: 'low' }, pick: { brain: 'sonnet', effort: 'low', stays: false } };
  assert.deepEqual([her(on, 'sent').as?.waits, her(on, 'sent').as?.says, her(on, 'sent').caption], [true, 'As [Sonnet], at [low] effort.', 'For today. [Back to usual]']);
  assert.equal(her(on).as?.waits, false, 'given also at rest: his touch never puts a word there that she has not said');
  for (const is of ['asleep', 'no', 'away'] as const) assert.deepEqual([her({}, is).caption, her(on, is).caption, her({}, is).as?.waits], [THINKS.not[is], `${THINKS.not[is]} [Back to usual]`, false]);
});

test('his touches in the words of home\'s address; a word that stands nowhere is none', () => {
  const touch = (does: string, words?: string) => changeOf(T, { on: BRAIN, does, with: words });
  assert.deepEqual([touch('choose', 'Sonnet'), touch('choose', 'extra'), touch('touch', 'Back to usual'), touch('choose', 'sonnet'), touch('choose')], [{ brain: 'sonnet' }, { effort: 'xhigh' }, { usual: true }, null, null]);
});
