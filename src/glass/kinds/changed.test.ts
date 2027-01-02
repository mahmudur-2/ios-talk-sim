// Which words of a line changed (changed.ts). Made-up lines only.
//   node --test src/glass/kinds/changed.test.ts
/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import { changedIn, changedLines } from './changed.ts';

test('the words that changed stand between those that both lines have, and each line is whole', () => {
  const all: [was: string, is: string, other: [string, string]][] = [
    ['Open 9 AM to 6 PM', 'Open 10 AM to 6 PM', ['9', '10']], ['Febuary classes', 'February classes', ['Febuary', 'February']], ['Join the list', 'Join the list today', ['', ' today']],
    ['the old old sign', 'the old sign', ['old ', '']], ['one', 'two', ['one', 'two']], ['the same', 'the same', ['', '']], ['', 'new', ['', 'new']],
  ];
  for (const [was, is, other] of all) { const [a, b] = changedIn(was, is); assert.deepEqual([a[1], b[1]], other, `${was} / ${is}`); assert.deepEqual([a.join(''), b.join('')], [was, is]); }
});

test('line by line where there are as many of them; nothing is marked where most of a line is another one, or where a line more stands there', () => {
  assert.deepEqual(changedLines(['Open 9 AM to 6 PM', 'Closed Monday'], ['Open 10 AM to 6 PM', 'Closed Monday']), [[['Open ', '9', ' AM to 6 PM'], ['Closed Monday', '', '']], [['Open ', '10', ' AM to 6 PM'], ['Closed Monday', '', '']]]);
  assert.deepEqual(changedLines(['We open at nine'], ['We are closed for the winter']), [[['We open at nine', '', '']], [['We are closed for the winter', '', '']]]);
  assert.deepEqual(changedLines(['a', 'b'], ['a']), [[['a', '', ''], ['b', '', '']], [['a', '', '']]]);
});
