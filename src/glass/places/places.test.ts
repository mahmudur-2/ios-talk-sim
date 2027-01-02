// The places, without glass: what Teach may say, and how a sentence is taken apart. Made-up data only.
//   node --test src/glass/places/places.test.ts
/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import { TEACH } from '../../look/words.ts';
import { teachOf } from './teach.ts';
import { handleFor, other, saying, twoOf } from './sentence.ts';

test('Teach in the first build: with today\'s abilities all she can do and all her ends; with nothing named she promises nothing', () => {
  // before: 'talk' and 'history'. Since Jan 2 she takes a picture or a file too, her hands make and change things, and his phone rings her reminders: three lines more of what she can do, and three ends less
  const NEW = ['toss', 'holds', 'reminders'];
  assert.deepEqual(teachOf(['talk', 'history', ...NEW]), { can: TEACH.can[1], ends: TEACH.ends[1].filter((l) => !NEW.includes(l.until)) });
  assert.deepEqual(teachOf(['talk', 'history']), { can: TEACH.can[1].filter((l) => !NEW.includes(l.by)), ends: TEACH.ends[1] });
  assert.deepEqual(teachOf([]), { can: [], ends: TEACH.ends[1] });
  assert.deepEqual(teachOf(['history']).can, [], 'without a talk there is no way to any of it');
  assert.deepEqual(teachOf(['talk']).can.some((l) => l.by === 'history'), false);
});
test('an end of hers goes when she names what opens it', () => {
  for (const l of TEACH.ends[1]) assert.equal(teachOf(['talk', l.until]).ends.some((x) => x.until === l.until), false, l.says);
});
test('her first sentence stands alone, the rest follows it', () => {
  assert.deepEqual(twoOf('I calculate. I don’t guess.'), ['I calculate.', 'I don’t guess.']);
  assert.deepEqual(twoOf('We talk, and you can cut me off.'), ['We talk, and you can cut me off.', '']);
});
test('a sentence he changes: only the handle he touched says something else, and one with two states turns over', () => {
  const as = { id: 'as', says: 'As [Opus], at [high] effort.', choices: [['Opus', 'Fable'], ['low', 'high', 'max']] };
  assert.equal(saying(as.says, 1, 'max'), 'As [Opus], at [max] effort.');
  assert.deepEqual([handleFor(as, 'max'), handleFor(as, 'Fable'), handleFor(as, 'none')], [1, 0, -1]);
  assert.equal(other(as, as.says, 0), 'Fable');
  assert.equal(other(as, saying(as.says, 0, 'Fable'), 0), 'Opus');
  assert.equal(other(as, as.says, 1), null, 'more than two states unfold');
  assert.equal(other({ id: 'back', says: 'I do that alone now. [Take it back].' }, 'I do that alone now. [Take it back].', 0), null, 'without choices it is an act by itself');
});
