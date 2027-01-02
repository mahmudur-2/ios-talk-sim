// What comes out of Apple's pickers (pick.ts over modules/media), with a made-up native side.
//   node --test src/phone/pick.test.ts
/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import type { NativeGives, Picked } from '../../modules/media/index.ts';
import { bytesToBase64 } from '../jobs/base64.ts';
import { TOSS_MAX_BYTES } from '../jobs/toss.ts';
import { GIVES } from '../look/words.ts';
import { highOf, makePick, MOST_BYTES, takes } from './pick.ts';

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

// the first bytes of a made-up JPEG: what a phone writes before the part that says how large the picture is (its name, its colours, its tables), then that part, then the picture itself
const jpeg = (high: number, wide: number, is = 0xc0) => { const part = (what: number, ...bytes: number[]) => [0xff, what, 0, bytes.length + 2, ...bytes], two = (n: number) => [n >> 8, n & 255]; return bytesToBase64(Uint8Array.from([0xff, 0xd8, ...part(0xe0, ...Array(14).fill(0)), ...part(0xe2, ...Array(200).fill(0xff)), ...part(0xdb, ...Array(65).fill(9)), ...part(0xc4, ...Array(29).fill(1)), ...part(is, 8, ...two(high), ...two(wide), 3), 0xff, 0xda, ...Array(40).fill(7)])); };
test('a picture says how high it is, so that See can show all of it; a file and a picture that does not say it are as before', async () => {
  assert.deepEqual([highOf(jpeg(1568, 1176)), highOf(jpeg(882, 1568)), highOf(jpeg(1200, 1200, 0xc2))], [1568 / 1176, 882 / 1568, 1]);
  for (const odd of ['', 'd2hvbGU=', jpeg(0, 0), jpeg(1568, 1176).slice(0, 320)]) assert.equal(highOf(odd), undefined);
  const high = async (kind: 'picture' | 'file') => { const it = await from({ canceled: false, id: 'k3', kind, base64: jpeg(1568, 1176), mime: 'image/jpeg', name: 'kiln.jpg' }).pick('photo'); return it && 'high' in it ? it.high : 'none'; };
  assert.deepEqual([await high('picture'), await high('file')], [1568 / 1176, 'none']);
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

test('what he sends here out of another app stands in his line, at the start of the app and while it runs; any other address is nobody\u2019s', async () => {
  const gives: unknown[] = [], asked: unknown[] = []; let each = (_: string) => {};
  const native = { take: async (...a: unknown[]): Promise<Picked> => { asked.push(a); if (String(a[0]).endsWith('big.mov')) return { canceled: false, why: 'big' }; if (String(a[0]).endsWith('torn.pdf')) throw new Error('made-up'); return { canceled: false, id: 'k9', kind: 'file', base64: 'YQ==', mime: 'application/pdf', name: 'a.pdf' }; } };
  takes(native, { first: async () => 'file:///made-up/Inbox/a.pdf', each: (f) => { each = f; } }, (it) => gives.push(it));
  await new Promise((r) => setImmediate(r));
  for (const a of ['https://made.up/page', 'file:///made-up/Inbox/big.mov', 'file:///made-up/Inbox/torn.pdf']) { each(a); await new Promise((r) => setImmediate(r)); }
  assert.deepEqual(asked.map((a) => (a as unknown[])[0]), ['file:///made-up/Inbox/a.pdf', 'file:///made-up/Inbox/big.mov', 'file:///made-up/Inbox/torn.pdf']);
  assert.deepEqual(gives, [{ id: 'k9', name: 'a.pdf', load: { kind: 'file', body: 'YQ==', mime: 'application/pdf', name: 'a.pdf' } }, { not: 'big' }, { not: 'unread' }]);
  const without: unknown[] = []; takes(null, { first: async () => 'file:///made-up/Inbox/a.pdf', each: () => {} }, (it) => without.push(it)); await new Promise((r) => setImmediate(r));
  assert.equal(without.length, 0, 'a build without the native part says nothing');
});
