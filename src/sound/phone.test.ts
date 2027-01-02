// The phone's sound (phone.ts) against a fake native side: order, ended, halt, dropped, taken, out, and his frames.
// Made-up data only.
//   node --test src/sound/phone.test.ts
/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import type { Piece } from '../talk/talk-line.ts';
import type { Opened, SoundEvent } from './port.ts';
import { FRAME_BYTES, makePhoneSound } from './phone.ts';
import { shareSound } from './share.ts';
import type { Native, NativeEvents } from './phone.ts';

// the fake native side: what it was asked, and its events on demand
function fakeNative(opened: Opened | Error = { ok: true, out: 'speaker' }) {
  const calls: string[] = [], played: { turn: number; id: number; seq: number; sampleRate: number; bytes: number[] }[] = [];
  const on: { [K in keyof NativeEvents]?: NativeEvents[K] } = {};
  let throwOnPlay = false;
  const native: Native = {
    async open(road) { calls.push(road === 'call' ? 'open' : `open ${road}`); if (opened instanceof Error) throw opened; return opened; },
    async move() { return { ok: false, why: 'sound', detail: 'no road here' }; },
    async ears() { return false; },
    roads: () => null,
    close() { calls.push('close'); },
    mic(m) { calls.push(`mic ${m}`); },
    play(turn, id, seq, sampleRate, pcm) {
      if (throwOnPlay) throw new Error('made-up refusal');
      played.push({ turn, id, seq, sampleRate, bytes: [...pcm] });
    },
    halt() { calls.push('halt'); },
    volume(v) { calls.push(`volume ${v}`); },
    pause() { calls.push('pause'); },
    resume() { calls.push('resume'); },
    awake(on) { calls.push(`awake ${on}`); },
    addListener(name, listener) { on[name] = listener; return { remove() { delete on[name]; } }; },
  };
  const emit = {
    frame: (bytes: number) => on.frame?.({ pcm: Uint8Array.from({ length: bytes }, (_, i) => i % 251) }),
    ended: (p: Piece) => on.ended?.({ turn: p.turn, id: p.id, seq: p.seq }),
    dropped: (p: Piece, why: string) => on.dropped?.({ turn: p.turn, id: p.id, seq: p.seq, why }),
    out: (out: 'earbuds' | 'speaker' | 'unknown', lost: boolean) => on.out?.({ out, lost }),
    away: (is: boolean) => on.away?.({ on: is }),
  };
  const sound = makePhoneSound(native);
  const events: SoundEvent[] = [];
  sound.listen((e) => events.push(e));
  return { sound, native, calls, played, emit, events, refuse: () => { throwOnPlay = true; } };
}
const piece = (turn: number, id: number, seq: number, bytes = 4): Piece =>
  ({ turn, id, seq, sampleRate: 24000, pcm: Uint8Array.from({ length: bytes }, (_, i) => (id * 10 + seq + i) % 256).buffer });
const kinds = (events: SoundEvent[]) => events.map((e) => ('seq' in e ? `${e.type} ${e.id}/${e.seq}` : e.type));

test('order: pieces go to the native player in the order given, with their rate and their bytes; ended comes back in that order', async () => {
  const f = fakeNative();
  assert.deepEqual(await f.sound.open(), { ok: true, out: 'speaker' });
  const pieces = [piece(1, 0, 1), piece(1, 1, 1), piece(1, 1, 2), piece(1, 2, 1, 6)];
  pieces.forEach((p) => f.sound.play(p));
  assert.deepEqual(f.played.map((p) => [p.turn, p.id, p.seq, p.sampleRate]), [[1, 0, 1, 24000], [1, 1, 1, 24000], [1, 1, 2, 24000], [1, 2, 1, 24000]]);
  assert.deepEqual(f.played[3]?.bytes, [...new Uint8Array(pieces[3]!.pcm)]);
  pieces.forEach((p) => f.emit.ended(p));
  assert.deepEqual(f.events, pieces.map((p) => ({ type: 'ended', turn: p.turn, id: p.id, seq: p.seq })));
});

test('ended: only for a piece that was given to play, and once', async () => {
  const f = fakeNative();
  await f.sound.open();
  const p = piece(1, 1, 1);
  f.emit.ended(p);
  assert.deepEqual(f.events, [], 'a piece never given');
  f.sound.play(p);
  f.emit.ended(p);
  f.emit.ended(p);
  assert.deepEqual(kinds(f.events), ['ended 1/1']);
});

test('halt: the native player halts; nothing halted gets ended or dropped, not even an event already on its way; a piece after it plays', async () => {
  const f = fakeNative();
  await f.sound.open();
  const [a, b, c] = [piece(1, 1, 1), piece(1, 1, 2), piece(1, 2, 1)];
  [a, b, c].forEach((p) => f.sound.play(p));
  f.emit.ended(a);
  f.sound.halt();
  assert.equal(f.calls.at(-1), 'halt');
  f.emit.ended(b);
  f.emit.dropped(c, 'made-up reason');
  assert.deepEqual(kinds(f.events), ['ended 1/1'], 'b and c were halted');
  const d = piece(2, 1, 1);
  f.sound.play(d);
  f.emit.ended(d);
  assert.deepEqual(kinds(f.events), ['ended 1/1', 'ended 1/1']);
  assert.equal(f.events[1]?.type === 'ended' && f.events[1].turn, 2);
});

test('dropped: the native why reaches the listener and that piece never gets ended; a native play that throws gives dropped', async () => {
  const f = fakeNative();
  await f.sound.open();
  const [a, b] = [piece(1, 1, 1), piece(1, 1, 2)];
  f.sound.play(a);
  f.sound.play(b);
  f.emit.dropped(a, 'not 16-bit sound');
  f.emit.ended(a);
  f.emit.ended(b);
  assert.deepEqual(f.events, [{ type: 'dropped', turn: 1, id: 1, seq: 1, why: 'not 16-bit sound' }, { type: 'ended', turn: 1, id: 1, seq: 2 }]);
  f.refuse();
  f.sound.play(piece(1, 2, 1));
  assert.deepEqual(f.events.at(-1), { type: 'dropped', turn: 1, id: 2, seq: 1, why: 'made-up refusal' });
});

test('out: passed on as it comes, with lost; something else takes the sound of a voice note: it is gone', async () => {
  const f = fakeNative();
  await f.sound.open();
  f.emit.out('earbuds', false);
  f.emit.out('speaker', true);
  f.emit.away(true);
  assert.deepEqual(f.events, [{ type: 'out', out: 'earbuds', lost: false }, { type: 'out', out: 'speaker', lost: true }, { type: 'taken' }]);
});

test('frames: his sound goes on in frames of exactly 640 bytes, in order, joined across native chunks; none while the mic is off', async () => {
  const f = fakeNative();
  await f.sound.open();
  f.emit.frame(1000);
  assert.equal(f.events.length, 0, 'the mic is off');
  f.sound.mic(true);
  assert.equal(f.calls.at(-1), 'mic true');
  f.emit.frame(1000);   // 1 frame, 360 bytes wait
  f.emit.frame(1000);   // 1360 bytes: 2 frames, 80 wait
  const frames = f.events.filter((e): e is Extract<SoundEvent, { type: 'frame' }> => e.type === 'frame');
  assert.equal(frames.length, 3);
  assert.ok(frames.every((e) => e.pcm.byteLength === FRAME_BYTES));
  const sent = frames.flatMap((e) => [...new Uint8Array(e.pcm)]);
  const given = [...Array.from({ length: 1000 }, (_, i) => i % 251), ...Array.from({ length: 1000 }, (_, i) => i % 251)];
  assert.deepEqual(sent, given.slice(0, 3 * FRAME_BYTES), 'every byte in order, none lost, none added');
  f.sound.mic(false);
  f.emit.frame(1000);   // an event already on its way after the mic went off
  f.sound.mic(true);
  f.emit.frame(600);    // the 80 bytes from before the off are gone: 600 bytes make no frame
  assert.equal(f.events.length, 3);
  f.emit.frame(40);
  assert.equal(f.events.length, 4);
  assert.deepEqual([...new Uint8Array((f.events[3] as Extract<SoundEvent, { type: 'frame' }>).pcm)].slice(0, 3), [0, 1, 2]);
});

test('open: the native answer as it is; a native throw becomes the sound did not start; open and close forget the frames and the pieces', async () => {
  const refused = fakeNative({ ok: false, why: 'microphone', detail: 'refused' });
  assert.deepEqual(await refused.sound.open(), { ok: false, why: 'microphone', detail: 'refused' });
  const broken = fakeNative(new Error('made-up engine error'));
  assert.deepEqual(await broken.sound.open(), { ok: false, why: 'sound', detail: 'made-up engine error' });

  const f = fakeNative();
  await f.sound.open();
  f.sound.mic(true);
  f.emit.frame(100);
  const p = piece(1, 1, 1);
  f.sound.play(p);
  f.sound.close();
  f.sound.close();
  assert.deepEqual(f.calls.filter((c) => c === 'close').length, 2, 'safe twice');
  f.emit.ended(p);
  f.emit.frame(1000);
  assert.deepEqual(f.events, [], 'nothing of a closed talk');
  await f.sound.open();
  f.sound.mic(true);
  f.emit.frame(600);
  assert.deepEqual(f.events, [], 'the 100 bytes before the close are gone');
});

test('listen: one listener; the function given back removes it, and an old remover does not remove a newer listener', async () => {
  const f = fakeNative();
  const seen: SoundEvent[] = [];
  const off = f.sound.listen((e) => seen.push(e));
  f.emit.out('speaker', false);
  assert.equal(f.events.length, 0, 'the first listener was replaced');
  off();
  f.emit.out('speaker', false);
  assert.equal(seen.length, 1);
  const later: SoundEvent[] = [];
  f.sound.listen((e) => later.push(e));
  off();
  f.emit.out('speaker', false);
  assert.equal(later.length, 1);
});

test('her voice for his cut-in: volume, pause and resume reach the native player in the order given; a piece given in a pause is given on, and clean comes back from open', async () => {
  const f = fakeNative({ ok: true, out: 'speaker', clean: true });
  assert.deepEqual(await f.sound.open(), { ok: true, out: 'speaker', clean: true });
  f.sound.play(piece(1, 1, 1));
  f.sound.volume?.(0.3); f.sound.pause?.();
  f.sound.play(piece(1, 1, 2));
  f.sound.resume?.(); f.sound.volume?.(1);
  assert.deepEqual(f.calls, ['open', 'volume 0.3', 'pause', 'resume', 'volume 1']);
  assert.deepEqual(f.played.map((p) => p.seq), [1, 2]);
});

test('the screen stays on for a talk: awake reaches the native player, also through the sound that talk and voice note share; an older native part without it is no fault', async () => {
  const f = fakeNative(), share = shareSound(f.sound), talk = share.port('talk'), note = share.port('voice-note');
  await talk.open(); talk.awake?.(true);
  note.awake?.(false);                                       // not its sound: nothing
  talk.awake?.(false); talk.close();
  assert.deepEqual(f.calls, ['open', 'awake true', 'awake false', 'close']);
  const old = fakeNative(); delete old.native.awake;
  old.sound.awake?.(true);
  assert.deepEqual(old.calls, []);
});
