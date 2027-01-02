// The roads of his microphone: how the phone takes his sound, one road while earbuds are there and one for the loudspeaker. Her line picks
// them (micRoads); this file decides when the native piece opens on which, and it plays and records nothing itself. Pure TypeScript.
// - call: Apple's call processing, as the app always had it. plain: no processing. studio: plain, with the earbuds' high quality microphone
//   where phone and earbuds have it (else the native piece takes plain). phone: the phone's own microphone, her voice in the earbuds.
// - Her line is open before most talks, so a talk opens on the right road at once. The newest value is kept on the phone: a talk that opens
//   before her line has spoken takes that one. A value that comes in a talk is for the next talk; only call is taken at once.
// - The way out changed (the earbuds came or went, or he chose the loudspeaker by hand while they stay connected): after SETTLE_MS of quiet a new engine
//   on the right road, MOVES times in WITHIN_MS at most. Both ways call: no other road is due, and only an engine that stopped gets a new one (the native piece goes on by itself only
//   where the ways in and out are still the ones its engine was made for: a used engine may keep the format of the old ones).
// - A road that does not start, that gives only exact zeros (the native piece says it after 2 s; a muted microphone is no fault) or nothing
//   at all for START_MS, or more than MOVES moves: call until this talk ends, once, and the report says why. Call does not start either: again
//   after AGAIN_MS, TRIES times in all (earbuds that change over and another app that lets go late need a moment); then the sound is gone (taken).
// - Something else has the phone's sound for a moment (away: a call that rings, Siri, an alarm): nothing starts until it is over, or until the app is
//   in front again (an end that never came); then a new engine. Not back after AWAY_MS: the sound is gone.
// - Her voice waits from before a new engine is asked for (breaks) until one runs and no other is due (calm): phone.ts.
// - A report after the opening and after each change (MicReport): numbers and the fixed words below, never the name of a device.
import type { Out } from '../talk/lines.ts';
import type { Clock } from '../talk/talk-line.ts';
import type { Opened, SoundEvent } from './port.ts';

export const ROADS = ['call', 'plain', 'studio', 'phone'] as const;
export type Road = (typeof ROADS)[number];
export type Roads = { earbuds: Road; speaker: Road };
export const CALL: Roads = { earbuds: 'call', speaker: 'call' };
export const SETTLE_MS = 400, MOVES = 3, WITHIN_MS = 10_000, START_MS = 5_000, AGAIN_MS = 500, TRIES = 6, AWAY_MS = 40_000;

// her line's micRoads. null: she gave none; a way out that is missing or that this app does not know: call
export function parseRoads(v: unknown): Roads | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null;
  const one = (x: unknown): Road => ROADS.find((r) => r === x) ?? 'call', { earbuds, speaker } = v as Record<string, unknown>;
  return { earbuds: one(earbuds), speaker: one(speaker) };
}

// why call (or, for unsupported, plain) is used and not the road that was asked for; null: the road that was asked for is used
export type Fell = 'zeros' | 'silent' | 'start' | 'restarts' | 'unsupported';
const INS = ['phone', 'bluetooth', 'wired', 'usb', 'none'] as const, OUTS = ['earbuds', 'speaker', 'unknown'] as const, MODES = ['standard', 'isolation', 'wide'] as const;
export type MicReport = {
  road: Road; asked: Road; fell: Fell | null;
  in: (typeof INS)[number] | 'other'; out: Out;
  rate: number; channels: number;                       // of the microphone, before it is made 16 kHz mono
  processing: boolean;                                  // Apple's call processing runs
  mode: (typeof MODES)[number] | 'other';               // his Mic Mode in the Control Center
  muted: boolean; delayMs: number;
};
// what the native piece says about the engine that runs. run: a new number for each engine
export type Facts = { run: number; road: string; in: string; out: string; rate: number; channels: number; processing: boolean; mode: string; muted: boolean; delayMs: number };
export type NativeOpened = Opened & { facts?: Facts };
export type RoadNative = {
  open(road: Road, buds: boolean): Promise<NativeOpened>;   // buds: her voice must come out of the earbuds; it gives them a moment to be the way out
  move(road: Road, buds: boolean): Promise<NativeOpened>;   // a new engine in the open talk; his microphone's gate and her loudness stay
  ears(): Promise<boolean>;                             // before a talk opens: earbuds are connected. Once it is open its way out says it (Facts.out)
  roads(keep: string | null): string | null;            // the text kept on the phone; a text given is kept from now on
};

const num = (v: number) => (Number.isFinite(v) ? Math.round(v) : 0);
const word = <T extends string, E extends string>(v: string, list: readonly T[], other: E): T | E => list.find((x) => x === v) ?? other;
export const reportOf = (f: Facts, asked: Road, fell: Fell | null): MicReport => ({
  road: word(f.road, ROADS, 'call'), asked, fell, in: word(f.in, INS, 'other'), out: word(f.out, OUTS, 'unknown'), rate: num(f.rate), channels: num(f.channels),
  processing: f.processing === true, mode: word(f.mode, MODES, 'other'), muted: f.muted === true, delayMs: num(f.delayMs) });

export function makeRoads(o: { native: RoadNative; clock: Clock; now: () => number; tell: (e: SoundEvent) => void; breaks?: () => void; calm?: () => void }) {
  const { native, clock, now, tell } = o;
  let hers: Roads = CALL;
  try { hers = parseRoads(JSON.parse(native.roads(null) ?? 'null')) ?? CALL; } catch { /* nothing kept that can be read: call */ }
  let talk = 0, used: Roads | null = null;              // used: the roads of the open talk; null: none is open, or a voice note is
  let on: Road = 'call', run = 0, ears = false, built = false, down: Fell | null = null, busy = false;   // on: the road asked of the native piece; built: whether earbuds were there then
  let live = 0, halted = 0, fails = 0;                  // the newest engine that gave his sound, and that stopped and could not go on; the tries in a row in which none started
  let moves: number[] = [], told = '', settling: (() => void) | undefined, dead: (() => void) | undefined;
  let off = false, from = 0, back: (() => void) | undefined;      // off: something else has the sound now, and from is the engine that it took it from; back: the limit for its return, until an engine runs again

  const asked = () => (used ?? CALL)[ears ? 'earbuds' : 'speaker'];
  const pick = (): Road => (down ? 'call' : asked());
  const need = () => used !== null && (halted === run || pick() !== on || (on !== 'call' && ears !== built));
  const quiet = () => { settling?.(); settling = undefined; dead?.(); dead = undefined; };
  const report = (f: Facts) => reportOf(f, asked(), down ?? (f.road !== on ? 'unsupported' : null));
  const settle = () => { settling?.(); settling = clock(SETTLE_MS, () => { settling = undefined; if (need()) void step(); else calm(); }); };
  const fall = (why: Fell) => { if (on === 'call' || down) return; down = why; settling?.(); settling = undefined; void step(); };
  // an engine runs and no other is due: her voice may go on
  const calm = () => {
    if (!used || busy || off || settling || halted === run) return;
    if (back) { back(); back = undefined; tell({ type: 'away', on: false }); }
    o.calm?.();
  };
  // an engine runs: its report
  function took(f: Facts) {
    run = f.run; ears = f.out === 'earbuds'; fails = 0;
    dead?.(); dead = on !== 'call' && live !== run && !off ? clock(START_MS, () => { dead = undefined; fall('silent'); }) : undefined;
    if (need()) settle();
    const r = report(f);
    told = JSON.stringify(r);
    return r;
  }
  const move = async (road: Road): Promise<NativeOpened> => {
    on = road; built = ears;
    o.breaks?.();
    try { return await native.move(road, built); } catch (e) { return { ok: false, why: 'sound', detail: String(e) }; }
  };
  async function step() {
    if (busy || off) return;                            // took() looks again when the move that runs is done, and away() when the sound is free
    const mine = talk;
    busy = true; quiet();
    if (pick() !== 'call') {
      moves = moves.filter((t) => now() - t < WITHIN_MS);
      if (moves.length < MOVES) moves.push(now()); else down = 'restarts';
    }
    let r = await move(pick());
    if (mine === talk && !r.ok && on !== 'call' && !off) { down = 'start'; r = await move('call'); }
    if (mine !== talk) return;                          // the talk closed meanwhile
    busy = false;
    if (!r.ok || !r.facts) {
      halted = run;
      if (off) return;
      if (++fails < TRIES) settling = clock(AGAIN_MS, () => { settling = undefined; void step(); });
      else { fails = 0; if (!back) tell({ type: 'taken' }); }   // back: what had the sound may still have it; its limit decides
      return;
    }
    if (r.facts.run > from) off = false;               // this engine began after that, so nothing else has the sound any more: no word of its return comes then
    tell({ type: 'mic', report: took(r.facts) });
    if (down && on !== 'call') return void step();      // it fell while it moved
    calm();
  }
  const over = () => { talk++; used = null; busy = off = false; fails = 0; quiet(); back?.(); back = undefined; };

  return {
    // ofHers: a talk with her, on her roads; else (a voice note) call
    async open(ofHers: boolean): Promise<Opened> {
      over();
      const mine = talk;
      down = null; moves = []; ears = false; on = 'call';
      const want = ofHers ? hers : null;
      if (want && (want.earbuds !== 'call' || want.speaker !== 'call')) {
        used = want; busy = true;                       // what the phone tells while it opens waits for took()
        try { ears = await native.ears(); } catch { /* not known: the loudspeaker's road, and took() looks again */ }
        on = pick();
      }
      built = ears;
      let r = await native.open(on, built).catch((e): NativeOpened => { if (on === 'call') throw e; return { ok: false, why: 'sound', detail: String(e) }; });
      if (mine === talk && !r.ok && r.why === 'sound' && on !== 'call') { down = 'start'; on = 'call'; r = await native.open(on, built); }
      if (mine !== talk) return r;
      busy = false;
      if (!r.ok || !r.facts) { used = null; return r; }
      const { facts, ...opened } = r;
      if (!want) return opened;
      used ??= want;
      return { ...opened, mic: took(facts) };
    },
    close: over,
    // her line's word (null: she gave none)
    roads(r: Roads | null) {
      const before = JSON.stringify(hers), text = JSON.stringify(r ?? CALL);
      hers = r ?? CALL;
      if (text !== before) native.roads(text);
      if (used && on !== 'call' && hers[ears ? 'earbuds' : 'speaker'] === 'call') { used = hers; settle(); }   // away from a road that she does not want (any more)
    },
    // the phone's sound changed its way. stopped: no engine runs: it stopped for the change and could not go on by itself, or not yet
    way({ stopped, ...f }: Facts & { stopped: boolean }) {
      if (!used) { if (stopped && !busy) tell({ type: 'taken' }); return; }   // none, or a voice note, which gets no new engine
      if (f.run < run) return;                          // of an engine that is gone
      ears = f.out === 'earbuds';
      if (stopped) halted = f.run; else if (halted === f.run) halted = 0;
      if (busy || off) return;
      if (need()) return settle();
      settling?.(); settling = undefined;               // what was due is not any more
      const r = report(f), text = JSON.stringify(r);
      if (text !== told) { told = text; tell({ type: 'mic', report: r }); }
      calm();
    },
    // something else has the phone's sound (on), or has given it back. The first time it is told (away); so is the return, once an engine runs
    away(away: boolean, of = run) {
      if (!used) { if (away) tell({ type: 'taken' }); return; }
      if (away) {
        off = true; from = of; halted = run;
        quiet();                                        // a microphone that gives nothing now is no dead road
        if (back) return;
        back = clock(AWAY_MS, () => { back = undefined; tell({ type: 'taken' }); });
        o.breaks?.();
        tell({ type: 'away', on: true });
      } else if (back && !busy) { off = false; fails = 0; settling?.(); settling = undefined; void step(); }
      else off = false;                                 // the try that runs looks again by itself
    },
    // her voice waits for an engine and nothing here is at work on one
    again() { if (used && !busy && !off && !settling) { halted = run; void step(); } },
    // the first word on his sound from engine n, on a road that is not call: a sample that is not zero (live), or 2 s of only zeros
    first(e: { run: number; live: boolean; muted: boolean }) {
      if (e.live) live = Math.max(live, e.run);
      if (!used || e.run !== run) return;
      dead?.(); dead = undefined;
      if (!e.live && !e.muted) fall('zeros');
    },
  };
}
