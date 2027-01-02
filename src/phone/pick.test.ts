// What comes out of Apple's pickers (pick.ts over modules/media), with a made-up native side.
//   node --test src/phone/pick.test.ts
/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import type { NativeGives, Picked } from '../../modules/media/index.ts';
import { TOSS_MAX_BYTES } from '../jobs/toss.ts';
import { GIVES } from '../look/words.ts';
import { makePick, MOST_BYTES } from './pick.ts';

const from = (comes: Picked | Error) => { const asked: Parameters<NativeGives['pick']>[] = []; return { asked, pick: makePick({ pick: async (...a) => { asked.push(a); if (comes instanceof Error) throw comes; return comes; } })! }; };

test('a phone without the native part has no plus; with it, he is asked where from', async () => {
  for (const native of [undefined, null, {}]) assert.equal(makePick(native), undefined);
  const r = from({ canceled: true });
  assert.equal(await r.pick('camera'), null, 'he took nothing');
  assert.deepEqual(r.asked, [['camera', MOST_BYTES]]);
});

test('a picture stands in his line as a small one, and goes up whole; a file shows its name', async () => {
  assert.deepEqual(await from({ canceled: false, id: 'k1', kind: 'picture', base64: 'd2hvbGU=', mime: 'image/jpeg', name: 'kiln.jpg', small: 'c21hbGw=' }).pick('photo'),
    { id: 'k1', name: GIVES.photo, looks: 'data:image/jpeg;base64,c21hbGw=', load: { kind: 'picture', body: 'd2hvbGU=', mime: 'image/jpeg', name: 'kiln.jpg' } });
  assert.deepEqual(await from({ canceled: false, id: 'k2', kind: 'file', base64: 'd2hvbGU=', mime: 'text/plain', name: 'list.txt' }).pick('file'),
    { id: 'k2', name: 'list.txt', load: { kind: 'file', body: 'd2hvbGU=', mime: 'text/plain', name: 'list.txt' } });
});

test('what the phone could not give says why, and never throws into the glass', async () => {
  for (const why of ['big', 'unread', 'camera'] as const) assert.deepEqual(await from({ canceled: false, why }).pick('file'), { not: why });
  assert.deepEqual(await from(new Error('made-up')).pick('photo'), { not: 'unread' });
});

test('the largest file goes through her door with his longest words beside it, and her sentence names that size', () => {
  const body = JSON.stringify({ kind: 'file', key: 'k'.repeat(40), name: '\u2013'.repeat(200), mime: 'm'.repeat(100), words: '\u2013'.repeat(2000), private: true, body: 'A'.repeat(Math.ceil(MOST_BYTES / 3) * 4) });
  assert.ok(Buffer.byteLength(body) <= TOSS_MAX_BYTES, String(Buffer.byteLength(body)));
  assert.ok(GIVES.not.big.includes(`${Math.floor(MOST_BYTES / 1e6)} MB`), GIVES.not.big);
});
