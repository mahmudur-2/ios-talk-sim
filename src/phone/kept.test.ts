// What the phone keeps for itself: it is there after a new start, it is written soon and not at every letter, and a broken file costs nothing else.
//   node --test src/phone/kept.test.ts
/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import { oldSound } from '../shell/talk.ts';
import { makeKept } from './kept.ts';

const disk = (text: string | null = null) => { const d = { text, wrote: 0, readSync: () => d.text, writeSync: (s: string) => { d.text = s; d.wrote += 1; } }; return d; };

test('his unsent words and the three facts are there after a new start', () => {
  const d = disk(), k = makeKept(d);
  assert.deepEqual([k.words.read(), k.owes.read(), k.opened.read(), k.since.read()], ['', false, false, 0]);
  k.words.write('the van'); k.owes.write(true); k.opened.write(true); k.since.write(5);
  k.flush();
  const again = makeKept(d);
  assert.deepEqual([again.words.read(), again.owes.read(), again.opened.read(), again.since.read()], ['the van', true, true, 5]);
});

test('it is written once for many letters, and at once when the app leaves the front', async () => {
  const d = disk(), k = makeKept(d, 20);
  for (const s of ['t', 'th', 'the']) k.words.write(s);
  assert.equal(d.wrote, 0);
  await new Promise((r) => setTimeout(r, 40));
  assert.deepEqual([d.wrote, JSON.parse(d.text!).words], [1, 'the']);
  k.flush();
  assert.equal(d.wrote, 1, 'nothing new, nothing written');
  k.words.write('the van'); k.flush();
  assert.deepEqual([d.wrote, JSON.parse(d.text!).words], [2, 'the van']);
});

test('a broken file, a wrong kind of value or a full phone cost him these facts and nothing else', () => {
  for (const bad of ['', 'not json', 'null', '7', '{"words":3,"owes":"yes","since":null}']) { const k = makeKept(disk(bad)); assert.deepEqual([k.words.read(), k.owes.read(), k.since.read()], ['', false, 0], bad); }
  const k = makeKept({ readSync: () => { throw new Error('closed'); }, writeSync: () => { throw new Error('full'); } });
  k.words.write('still here'); k.flush();
  assert.equal(k.words.read(), 'still here');
});

test('the sweep for old sound files at the start does not take it for one', () => { assert.equal(oldSound('her.json'), false); });
