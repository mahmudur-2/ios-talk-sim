// src/sound/phone.ts: the port of the phone's sound (port.ts) made real over the native piece (modules/sound).
// - The native piece owns Apple's sound: the session (play and record, voice processing, the loudspeaker or the earbuds), the
//   engine from open() to close(), the player (pieces in a row; `ended` when a piece has played back to its end) and Apple's
//   notices (`away`, `out`).
// - This side keeps the port's promises that a native event already on its way could break: his sound goes on only in frames of
//   640 bytes and only while the mic is on; a piece that was halted, or given before a close, never gets `ended` or `dropped`.
// - Her voice outlives the engine. When the phone's sound changes its way in the middle of her answer (earbuds in or out, the loudspeaker, a call
//   that rings), the native player loses the pieces that wait (`dropped` with moved). Here they are kept, with those given meanwhile, and once the
//   sound stands again (roads.ts: calm) they are all given once more, in order. She begins a little before the word she was in: at the quietest spot
//   NEAR_MS to BACK_MS before the place, for the last of it may have gone into an earbud that was out already. The talk sees none of this.
// - A piece that comes too late leaves a hole in the middle of her sentence, and that sounds broken. On a good line there is none: her pieces come faster than she
//   speaks, and she begins with the first of them. Where one was heard, she waits a moment from then on each time she begins after a silence, until so much more of
//   her lies here or so much time is over (HOLES).
// - The roads of his microphone (roads.ts): which one a talk opens on, and when it moves to another.
// The app gives the native module (modules/sound/index.ts); the tests give a fake one.
import type { Out } from '../talk/lines.ts';
import { loudness } from '../talk/cut-in.ts';
import { realClock } from '../talk/talk-line.ts';
import type { Clock, Piece } from '../talk/talk-line.ts';
import { makeRoads } from './roads.ts';
import type { Facts, RoadNative } from './roads.ts';
import type { Sound, SoundEvent } from './port.ts';

export const FRAME_BYTES = 640;   // 20 ms of his sound: 16 kHz, 16 bit, mono
export const NEAR_MS = 250, BACK_MS = 1_200;
export const STUCK_MS = 2_000;    // her voice waits this long and no word came from the sound: a new engine is asked for
export const HOLES = { from: 10, more: 40, most: 240, clean: 8 };   // a silence of more than `from` ms is a hole; she waits for its length and `more`, `most` at most; after `clean` answers without one for half of that
const LIFE = 1_000_000;           // each time the pieces are given again their turn numbers go up by this on the native side, so that a late word about the first time is known as one

type Key = { turn: number; id: number; seq: number };
// the native piece as JavaScript sees it (modules/sound/ios/PhoneSoundModule.swift)
export type NativeEvents = {
  frame: (e: { pcm: Uint8Array }) => void;   // his sound as it comes: 16 kHz, 16 bit, mono, little-endian, any length
  ended: (e: Key) => void;
  dropped: (e: Key & { why: string; moved?: boolean }) => void;              // moved: nothing is wrong with the piece, its engine went away under it
  out: (e: { out: Out; lost: boolean }) => void;
  away: (e: { on: boolean; run?: number }) => void;                          // something else has the sound for a moment, or has given it back. run: the engine that was there then
  way: (e: Facts & { stopped: boolean }) => void;                            // after a change of the phone's way in or out
  first: (e: { run: number; live: boolean; muted: boolean }) => void;        // roads.ts
};
export type Native = RoadNative & {
  close(): void;
  mic(on: boolean): void;
  play(turn: number, id: number, seq: number, sampleRate: number, pcm: Uint8Array): void;
  halt(): void;
  volume(v: number): void;
  pause(): void;
  resume(): void;
  awake?(on: boolean): void;   // an older native part has none
  addListener<K extends keyof NativeEvents>(name: K, listener: NativeEvents[K]): { remove(): void };
};

const lengthMs = (p: Piece) => (500 * p.pcm.byteLength) / p.sampleRate;
// her sound from the quietest 20 ms that begins NEAR_MS to BACK_MS before the place `at` (ms) in `first`, up to the end of it; past: what sounded right before it
export function goingBack(past: Piece[], first: Piece, at: number): Uint8Array<ArrayBuffer> {
  const all = new Uint8Array([...past, first].reduce((n, p) => n + (p.pcm.byteLength & ~1), 0)), samples = (ms: number) => Math.round((ms * first.sampleRate) / 1000);
  let end = 0;
  for (const p of [...past, first]) { all.set(new Uint8Array(p.pcm, 0, p.pcm.byteLength & ~1), end); end += p.pcm.byteLength & ~1; }
  const place = (end - (first.pcm.byteLength & ~1)) / 2 + samples(at), near = place - samples(NEAR_MS), step = Math.max(1, samples(10));
  let best = Math.max(0, place - samples(BACK_MS)), low = Infinity;
  for (let i = best; i <= near; i += step) { const l = loudness(all.buffer, i, 2 * step); if (l <= low) { low = l; best = i; } }
  return all.slice(2 * best);
}

export function makePhoneSound(native: Native, clock: Clock = realClock, now: () => number = Date.now): Sound {
  let on: ((e: SoundEvent) => void) | null = null;
  let micOn = false, rest = new Uint8Array(0);   // rest: his sound that does not fill a frame yet
  let waiting: Piece[] = [], past: { p: Piece; at: number }[] = [];   // the pieces that have not ended, been dropped or been halted; and those that ended last, with when
  let headAt = 0, pausedAt: number | null = null, life = 0;   // headAt: when the first of them began to sound; pausedAt: since when she is silent for him
  // the sound is between two engines, and she was `broke` ms into the first waiting piece (null: the sound stands); stuck: the limit for it
  let broke: number | null = null, stuck: (() => void) | undefined;
  // until: when the last of her sound that was given on is over; before: the piece before this one; late: what she waits for when she begins; good: her answers since the last hole; held: she waits, with these
  let until = 0, before: Piece | null = null, late = 0, good = 0, held: Piece[] | null = null, holds: (() => void) | undefined;
  const tell = (e: SoundEvent) => on?.(e);
  const time = () => pausedAt ?? now();
  const lets = () => { const all = held ?? []; held = null; holds?.(); holds = undefined; if (all.length && waiting[0] === all[0]) headAt = time(); return all; };
  const begins = () => lets().forEach((p) => hand(p));

  // the sound changes its way: her pieces wait here from now on
  const breaks = () => {
    if (broke !== null) return;
    lets(); before = null; until = 0;
    native.halt(); if (pausedAt !== null) native.pause();   // a piece given in this very moment may already sound on an engine that runs again: it comes once more, in its place
    broke = waiting.length ? Math.max(0, Math.min(lengthMs(waiting[0]), time() - headAt)) : 0;
    const from = time();
    past = past.filter((x) => from - x.at < BACK_MS);
    look();
  };
  const look = () => { stuck = clock(STUCK_MS, () => { stuck = undefined; if (broke === null) return; roads.again(); look(); }); };
  const stands = () => { broke = null; stuck?.(); stuck = undefined; };
  const hand = (p: Piece, pcm = new Uint8Array(p.pcm)) => {
    until = Math.max(until, time()) + (500 * pcm.byteLength) / p.sampleRate;
    try { native.play(p.turn + LIFE * life, p.id, p.seq, p.sampleRate, pcm); }
    catch (e) { drop(waiting.indexOf(p), e instanceof Error ? e.message : String(e)); }
  };
  const calm = () => {
    if (broke === null) return;
    const at = broke, [first, ...more] = waiting;
    stands();
    if (!first) return;
    life++;
    headAt = time();
    hand(first, goingBack(past.filter(({ p }) => p.turn === first.turn && p.sampleRate === first.sampleRate).map(({ p }) => p), first, at));
    more.forEach((p) => hand(p));
  };
  const roads = makeRoads({ native, clock, now, tell, breaks, calm });

  const find = (k: Key) => (Math.floor(k.turn / LIFE) === life ? waiting.findIndex((p) => p.turn === k.turn % LIFE && p.id === k.id && p.seq === k.seq) : -1);
  const leaves = (i: number) => { const [p] = waiting.splice(i, 1); if (i === 0) { headAt = time(); if (broke !== null) broke = 0; } return p; };
  const drop = (i: number, why: string) => { if (i < 0) return; const { turn, id, seq } = leaves(i); tell({ type: 'dropped', turn, id, seq, why }); };
  const reset = () => { micOn = false; rest = new Uint8Array(0); lets(); before = null; until = 0; waiting = []; past = []; pausedAt = null; stands(); };

  native.addListener('frame', ({ pcm }) => {
    if (!micOn) return;
    const all = new Uint8Array(rest.length + pcm.length);
    all.set(rest);
    all.set(pcm, rest.length);
    rest = all;
    while (micOn && rest.length >= FRAME_BYTES) {
      const frame = rest.slice(0, FRAME_BYTES);
      rest = rest.slice(FRAME_BYTES);
      tell({ type: 'frame', pcm: frame.buffer });
    }
  });
  native.addListener('ended', (k) => {
    const i = find(k);
    if (i < 0) return;
    const p = leaves(i), at = time();
    past = [...past.filter((x) => at - x.at < BACK_MS), { p, at }];
    tell({ type: 'ended', turn: p.turn, id: p.id, seq: p.seq });
  });
  native.addListener('dropped', (k) => { const i = find(k); if (i < 0) return; if (k.moved) breaks(); else drop(i, k.why); });
  native.addListener('out', (e) => tell({ type: 'out', out: e.out, lost: e.lost }));
  native.addListener('away', (e) => roads.away(e.on, e.run));
  native.addListener('way', roads.way);
  native.addListener('first', roads.first);

  return {
    async open(hers = false) {
      reset();
      try { return await roads.open(hers); }
      catch (e) { return { ok: false, why: 'sound', detail: e instanceof Error ? e.message : String(e) }; }
    },
    roads: roads.roads,
    close() { reset(); roads.close(); native.close(); },
    mic(m) {
      micOn = m;
      if (!m) rest = new Uint8Array(0);
      native.mic(m);
    },
    play(p: Piece) {
      const goes = before?.turn === p.turn && before.id === p.id, silent = time() - until;   // goes: her sentence goes on
      if (before && before.turn !== p.turn && ++good >= HOLES.clean) { good = 0; late = late > HOLES.more ? late / 2 : 0; }
      if (goes && !held && broke === null && pausedAt === null && silent > HOLES.from) { late = Math.min(HOLES.most, late + silent + HOLES.more); good = 0; }
      before = p;
      if (!waiting.length) headAt = time();
      waiting.push(p);
      if (broke !== null) return;
      if (held) { held.push(p); if (held.reduce((ms, x) => ms + lengthMs(x), 0) >= lengthMs(held[0]!) + late) begins(); return; }
      if (goes || !late || silent <= 0 || p.id < 1) return hand(p);
      held = [p]; holds = clock(late, begins);
    },
    halt() { lets(); before = null; until = 0; waiting = []; past = []; pausedAt = null; if (broke !== null) broke = 0; native.halt(); },
    volume(v) { native.volume(v); },
    pause() { pausedAt ??= now(); native.pause(); },
    resume() { if (pausedAt !== null) { headAt += now() - pausedAt; until += now() - pausedAt; } pausedAt = null; native.resume(); },
    wake() { roads.away(false); },
    awake(on) { native.awake?.(on); },
    listen(fn) {
      on = fn;
      return () => { if (on === fn) on = null; };
    },
  };
}
