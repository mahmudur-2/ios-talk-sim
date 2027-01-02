// When her card on the lock screen gets a new picture, on a made-up clock and a made-up iPhone.   node --test src/outside/card.test.ts
import assert from 'node:assert/strict';
import test from 'node:test';
import { makeCard } from './card.ts';
import type { CardPicture } from './card.ts';

function phone(may = true) {
  let now = 100_000, waits: { at: number; f: () => void }[] = []; const got: [number, CardPicture, number][] = []; let begun = 0, ended = 0;
  const card = makeCard({ may: () => may, begin: async () => { begun++; return may; }, turn: (p, stands) => { got.push([now, p, stands]); }, end: () => { ended++; } }, () => 'peach', (ms, f) => { const w = { at: now + ms, f }; waits.push(w); return () => { waits = waits.filter((x) => x !== w); }; }, () => now);
  const goes = (ms: number) => { const to = now + ms; for (;;) { const w = waits.filter((x) => x.at <= to).sort((a, b) => a.at - b.at)[0]; if (!w) break; waits = waits.filter((x) => x !== w); now = w.at; w.f(); } now = to; };
  return { card, got, goes, counts: () => [begun, ended], rest: () => new Promise((ok) => setTimeout(ok, 2)) };
}
const talk = { open: true, speaks: false, shut: false, front: false }, voice = (loud: number, ms = 3000) => ({ piece: 'x', loud: Array.from({ length: ms / 20 }, () => loud) });

test('a talk lays the card down and its end takes it away; while the app is in front it gets no new picture, and the newest the moment he leaves the app', async () => {
  const p = phone(); p.card.is({ ...talk, open: false }); p.card.is({ ...talk, front: true }); await p.rest(); assert.deepEqual(p.counts(), [1, 0]);
  p.goes(5000); p.card.his(0.8); p.card.is({ ...talk, front: true, speaks: true }); assert.equal(p.got.length, 0);
  p.card.is({ ...talk, speaks: true }); assert.deepEqual([p.got.length, p.got[0][1].speaks, p.got[0][1].rings, p.got[0][1].look], [1, true, 1, 'peach']);
  p.card.is({ ...talk, open: false }); p.goes(60_000); assert.deepEqual([p.counts(), p.got.length], [[1, 1], 1]);
});

test('never two pictures in two seconds, and the last one is always the truth', async () => {
  const p = phone(); p.card.is(talk); await p.rest(); p.goes(3000);
  for (let i = 0; i < 100; i++) { p.card.his(0.7); p.goes(40); }              // four seconds of his voice, a frame every 40 ms
  p.card.is({ ...talk, speaks: true }); p.card.hers(voice(0.7)); p.goes(1000); p.card.hers(voice(0.3)); p.card.is(talk); p.goes(10_000);
  p.got.reduce((a, b) => { assert.ok(b[0] - a[0] >= 2000, `${b[0] - a[0]} ms`); return b; });
  assert.deepEqual([p.got.at(-1)![1].speaks, p.got.at(-1)![1].rings], [false, 2]);
});

test('a lit card falls back by itself: it stands for its phrase and two seconds more; each phrase has a pose of its own; quiet and a shut ear close no ring', async () => {
  const p = phone(); p.card.is(talk); await p.rest(); p.goes(3000); p.card.his(0.1); assert.equal(p.got.length, 0);
  p.card.is({ ...talk, speaks: true }); p.goes(2000); p.card.hers(voice(0.75, 5000)); assert.deepEqual([p.got.at(-1)![2], p.got.at(-1)![1].size], [7000, 1.12]); p.goes(2000); p.card.hers(voice(0.75, 5000)); const [a, b] = p.got.slice(-2).map((x) => x[1]); assert.ok(a.turn !== b.turn && a.size !== b.size);
  p.card.is({ ...talk, shut: true }); p.goes(2000); const many = p.got.length; p.card.his(0.9); p.goes(4000); assert.equal(p.got.length, many); assert.equal(p.got.at(-1)![1].shut, true);
});

test('iOS gives no card, or he ends the talk before it lies there: nothing more is sent, and none is left behind', async () => {
  const no = phone(false); no.card.is(talk); await no.rest(); no.goes(5000); no.card.his(0.9); no.goes(5000); assert.deepEqual([no.got.length, no.counts()], [0, [0, 0]]); no.card.is({ ...talk, open: false }); assert.deepEqual(no.counts(), [0, 0]);
  const quick = phone(); quick.card.is(talk); quick.card.is({ ...talk, open: false }); await quick.rest(); assert.deepEqual(quick.counts(), [1, 2]);
});
