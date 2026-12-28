// His cut-in: what he may do to her voice while she talks. Pure TypeScript: it gets 20 ms frames of his sound and says what to do with
// hers (Hands); it plays nothing and sends nothing itself. The numbers come from her line (parseEar), so they change without a new app.
// - She gets quieter after duckMs of his sound and is silent after stopMs. What the sound was, her ear says (ask -> answer): words: cut;
//   a listening sound, a cough, a noise or her own echo: she talks on from where she went silent. Nothing of her reply is lost for it.
// - A sound that ends before stopMs never makes her silent, but her ear still looks for a short "no" or "wait" in it. She stays quieter until it has said so.
// - In her first second a sound of firstStopMs makes her silent at once; after againMs of quiet, and not before her ear has said
//   that it was no words (waitMs at most), she says that line again from its start.
// - His sound counts only when it is louder than the floor and than her echo can be (echo, a share of her own loudness). That share
//   doubles only on proof of her echo, never while she plays nothing: her ear knew her own words in the sound; or the sound ended as she
//   went silent or quieter and was there again as soon as she was back (BACK_MS). A cough or a listening sound does the first by chance,
//   not both, and a listening sound that her ear knows is his. On the loudspeaker (speaker) only silent counts, not quieter: four short sounds of his in a row would make her
//   deaf to him. The share falls back by half at each turn of his, and wholly at a real cut-in.
// - Her turn is over and his is on its way (yours): nothing is stopped or asked any more, and a sound of his that has begun or has just
//   ended (a short "yes" on her last word) goes whole into his turn; only one that her ear calls her own words does not. So a sound that
//   began while she still played is asked about first, and his turn waits for that answer (yours is false until then; ready says it came;
//   at the latest after stopMs + gapMs + waitMs): her server answers no question once his turn has begun. No answer: it is his.
//   A sound that was no cut-in, and after which she came to her end within BACK_MS, is his too.
// - thinkMax (used by the talk): the same limit for his cut-ins while she only thinks, with a count of its own: a man who thinks aloud goes on
//   five or six times; other voices would else keep her from ever answering.
// - rowMax (used by the talk): after so many cut-ins in a row, with no answer of hers heard to its end between them, she finishes one.
// - All of his sound since a little before his first word is kept (KEEP_MS at most), and take() gives it to his turn: his first word first.
// - No answer in waitMs, or no line to ask on: no words are known, so it is as if her ear had found none: she talks on. Words that come
//   late still stop her while his sound goes on. Paused and no frame comes any more: she talks on.
// - speaker (used by the talk): also while her voice comes from the loudspeaker.
import { parseRoads } from '../sound/roads.ts';
import type { Roads } from '../sound/roads.ts';
import type { Clock } from './talk-line.ts';

export type EarAt = {
  floor: number; echo: number; duckMs: number; duck: number; stopMs: number; gapMs: number; headMs: number;
  firstMs: number; firstStopMs: number; againMs: number; sureMs: number; waitMs: number; rowMax: number; think: boolean; speaker: boolean; thinkMax?: number;
};
export type Say = 'words' | 'back' | 'none' | 'echo';
const NUMBERS = ['floor', 'echo', 'duckMs', 'duck', 'stopMs', 'gapMs', 'headMs', 'firstMs', 'firstStopMs', 'againMs', 'sureMs', 'waitMs', 'rowMax'] as const;
const SAYS: readonly unknown[] = ['words', 'back', 'none', 'echo'];

// her two lines for this: { type: "line", liveEar } (the numbers; without them there is no cut-in) and { type: "peek", n, say }. The first
// one also carries micRoads (roads.ts); roads: only when she gave them
export type EarLine = { type: 'ear'; at: EarAt | null; roads?: Roads } | { type: 'peek'; n: number; say: Say };
export function parseEar(data: string): EarLine | null {
  let j: { type?: unknown; liveEar?: Record<string, unknown>; micRoads?: unknown; n?: unknown; say?: unknown };
  try { j = JSON.parse(data); } catch { return null; }
  if (j?.type === 'peek') return Number.isInteger(j.n) && SAYS.includes(j.say) ? { type: 'peek', n: j.n as number, say: j.say as Say } : null;
  if (j?.type !== 'line') return null;
  const e = j.liveEar, roads = parseRoads(j.micRoads);
  const good = !!e && NUMBERS.every((k) => typeof e[k] === 'number' && Number.isFinite(e[k]) && (e[k] as number) >= 0);
  return { type: 'ear', at: good ? ({ ...e, think: e.think === true, speaker: e.speaker === true } as EarAt) : null, ...(roads ? { roads } : {}) };
}

export const THINK_MAX = 8;                             // thinkMax when her line gives none
export const FRAME_MS = 20, LEAD_MS = 300, KEEP_MS = 30_000, STUCK_MS = 3_000, MIRROR_MS = 160, BACK_MS = 400, THOUGHT_MS = 3_000, JOIN_MS = 100;
// how loud 16-bit mono sound is (RMS, 0 to 1)
export function loudness(pcm: ArrayBuffer, from = 0, samples = Math.floor(pcm.byteLength / 2)) {
  const v = new DataView(pcm), end = Math.min(from + samples, Math.floor(pcm.byteLength / 2));
  let sum = 0;
  for (let i = from; i < end; i++) { const x = v.getInt16(2 * i, true) / 32768; sum += x * x; }
  return end > from ? Math.sqrt(sum / (end - from)) : 0;
}
// the loudest 20 ms of a piece of hers
export function loudest(pcm: ArrayBuffer, rate: number) {
  const step = Math.max(1, Math.round(rate / 50)), n = Math.floor(pcm.byteLength / 2);
  let top = 0;
  for (let i = 0; i < n; i += step) top = Math.max(top, loudness(pcm, i, step));
  return top;
}
// Without Apple's call processing his microphone is quieter, up to 36 dB, and his voice may never pass the floor. So on such a road his
// sound is weighed louder, for the floor and the echo only; what goes to her stays as it is. How much his own words say: of each turn that
// her ear found words in, the loudness that five of its frames reach (a click has fewer), halfway with what was known before. That becomes
// OWN, as loud as his voice comes over the call road; never quieter than it is, and at most 36 dB louder. Nothing is learned from quiet,
// so a silent room does not turn it up.
export const OWN = 0.11, MOST = 63;
export const learn = (before: number, frames: ArrayBuffer[]) => {
  const now = frames.map((f) => loudness(f)).sort((a, b) => b - a)[4] ?? 0;
  return !now ? before : before ? Math.sqrt(before * now) : now;
};
export const gainOf = (own: number) => (own ? Math.min(MOST, Math.max(1, OWN / own)) : 1);
const join = (frames: ArrayBuffer[]) => {
  const all = new Uint8Array(frames.reduce((n, f) => n + f.byteLength, 0));
  let at = 0;
  for (const f of frames) { all.set(new Uint8Array(f), at); at += f.byteLength; }
  return all.buffer;
};

export type Hands = {
  volume(v: number): void;                             // her voice: 1, or the share duck
  pause(): void;                                       // silent, where she is
  resume(): void;                                      // on from there
  again(): void;                                       // the line she was in, from its start
  ask(n: number, short: boolean, pcm: ArrayBuffer): boolean;   // what is this sound? false: the line is closed
  cut(): void;                                         // he has the floor; his sound waits in take()
  gain?(): number;                                     // how much louder his sound is weighed (gainOf); none: 1
  ready(): void;                                       // his turn may be asked for now (yours said no)
};

export function makeCutIn(at: EarAt, clock: Clock, hands: Hands) {
  let kept: ArrayBuffer[] = [], heard = 0;             // his sound: a little before his first word, then all of it; heard: frames so far
  let state: 'quiet' | 'sound' | 'over' | 'cut' = 'quiet';   // over: his sound ended, and her ear's answer or the quiet of againMs is awaited
  let voice = 0, quiet = 0;                            // of the sound now: ms to its last loud frame, ms of quiet after it
  let first = false, ducked = false, paused = false, deaf = false;   // deaf: a noise that goes on is no longer asked about
  let hushed: number | null = null;                    // how long his sound was when she went silent
  let level = 0, suspect = false, back = -BACK_MS;     // of the last sound: her loudest in it, and whether it ended as she went silent or quieter; back: the frame at which she was last back
  let before: { voice: number; quiet: number; level: number; suspect: boolean; first: boolean; alone: boolean; asks: number; long: boolean } | null = null;   // the sound that her ear still reads, while the next one has begun
  let free = false, check: (() => void) | null = null; // free: her turn is over, his has not begun (yours); check: his sound may still be her echo, and his turn waits (it ends the timer)
  let n = 0, asks = 0, long = false, leak = at.echo;   // n: the newest question; asks, long: of this sound
  let wait: (() => void) | undefined, guard: (() => void) | undefined;

  const volume = (v: number) => { if ((v < 1) !== ducked) { ducked = v < 1; if (!ducked) back = heard; hands.volume(v); } };
  const pause = () => {
    if (paused) return;
    paused = true; hushed = voice; hands.pause();
    let seen = heard;
    const look = () => { guard = clock(STUCK_MS, () => { if (heard === seen) return rest(); seen = heard; look(); }); };
    look();
  };
  const go = (again = false) => { guard?.(); guard = undefined; if (paused) { paused = false; back = heard; if (again) hands.again(); else hands.resume(); } volume(1); };
  const lead = () => { kept = kept.slice(-LEAD_MS / FRAME_MS); };
  const forget = () => { wait?.(); wait = undefined; };
  let gone: { all: ArrayBuffer[]; at: number } | null = null;   // his last sound that was no cut-in, while she may end right after it
  // a sound that began while nothing of hers played, or in her first second, and that her ear could not read or took for a listening
  // sound: most often a short first word of the rest of his thought ("and"). When he goes on within THOUGHT_MS it stands in front of
  // that, with no pause between that would end his turn
  let alone = false;                                            // the sound now began while nothing of hers played
  let word: { all: ArrayBuffer[]; at: number } | null = null;
  // it was nothing: she talks on, and the next sound is a new one
  function rest(echo = false) {
    if (!echo && !deaf && (alone || first) && voice >= at.duckMs) word = { all: kept.slice(0, kept.length - Math.max(0, quiet - at.gapMs) / FRAME_MS), at: heard };
    gone = echo || deaf || voice < at.duckMs ? null : { all: kept, at: heard }; forget(); hushed = null; state = 'quiet'; voice = quiet = asks = 0; long = deaf = false; lead(); go();
  }
  function mirrored() { if (level > 0) leak = Math.min(1, leak * 2); }   // the sound was her echo: from now on his must be louder
  // his turn needs to wait no more. nothing: what waited was no sound of his
  function checked(nothing = false) {
    if (!check) return;
    check(); check = null; forget();
    if (nothing) { state = 'quiet'; kept = []; }
    hands.ready();
  }
  // a sound begins
  function onset(hers: number) {
    if (state === 'quiet' && word) { if (heard - word.at <= THOUGHT_MS / FRAME_MS) kept = [...word.all, ...kept.slice(-JOIN_MS / FRAME_MS)]; word = null; }
    if (suspect && hers > 0 && heard - back <= BACK_MS / FRAME_MS) mirrored();
    suspect = false; level = hers; alone = hers === 0;
    state = 'sound'; voice = FRAME_MS; quiet = 0;
  }
  function cut() { forget(); hushed = null; leak = at.echo; guard?.(); guard = undefined; state = 'cut'; hands.cut(); }
  // no words in it, as far as anybody knows
  function nothing() {
    if (state === 'over') { if (long || !paused) rest(); return; }   // a short one in her first second: the quiet of againMs brings her back
    if (asks > 1) { deaf = true; go(); }              // twice no words, and it still goes on: a noise
  }
  function ask(short: boolean) {
    forget();
    asks++; long = !short;
    if (!hands.ask(++n, short, join(kept.slice(-Math.floor(at.headMs / FRAME_MS))))) return free ? checked() : nothing();
    wait = clock(at.waitMs, () => { wait = undefined; if (free) checked(); else nothing(); });
  }

  return {
    // 20 ms of his sound that has gone into his turn: only the newest is remembered, in case he goes on right after its end
    past(pcm: ArrayBuffer) { if (state === 'quiet') { kept.push(pcm); lead(); } },
    // his sound since the end of what she has read of his last turn: he may have gone on already
    since(frames: ArrayBuffer[]) { if (state !== 'quiet' || free) return; kept = []; for (const f of frames) this.frame(f, 0, 0); },
    // 20 ms of his sound; hers: how loud she plays now (0: not); herMs: how long her voice has sounded in this turn
    frame(pcm: ArrayBuffer, hers: number, herMs: number) {
      heard++;
      if (kept.length < KEEP_MS / FRAME_MS) kept.push(pcm);
      if (state === 'cut') return;
      if (gone) { if (heard - gone.at > BACK_MS / FRAME_MS) gone = null; else gone.all.push(pcm); }
      level = Math.max(level, hers);
      const loud = loudness(pcm) * (hands.gain?.() ?? 1) > Math.max(at.floor, leak * hers);
      if (free) {
        if (state === 'quiet') { if (!loud) return lead(); return void (state = 'sound'); }
        if (!check || wait || state === 'over') return;
        if (loud) { voice += quiet + FRAME_MS; quiet = 0; } else quiet += FRAME_MS;
        if (quiet >= at.gapMs) { if (voice < at.duckMs) return checked(true); state = 'over'; ask(voice < at.stopMs); }
        else if (voice >= at.stopMs) ask(false);
        return;
      }
      if (state === 'quiet') {
        if (!loud) return lead();
        onset(hers); first = herMs < at.firstMs;
        return;
      }
      if (state === 'over') {
        if (loud) { before = wait ? { voice, quiet, level, suspect, first, alone, asks, long } : null; onset(hers); asks = 0; long = false; return; }   // he goes on after a short sound: it stays in front
        quiet += FRAME_MS;
        if (paused && !long && quiet >= at.againMs && !wait) go(true);   // not before her ear has said what it was, or its limit
        if (!paused && !wait) rest();
        return;
      }
      if (loud) { voice += quiet + FRAME_MS; quiet = 0; } else quiet += FRAME_MS;
      if (quiet >= at.gapMs) {                          // his sound has ended
        if (hushed !== null ? voice - hushed <= MIRROR_MS : !at.speaker && ducked && voice - at.duckMs <= 2 * FRAME_MS) suspect = true;
        hushed = null;
        // a very short sound after one that her ear still reads: that one is over again, as if this were its quiet; its answer decides, or its limit (waitMs)
        if (!deaf && wait && before && voice < at.duckMs) { quiet += before.quiet + voice; ({ voice, suspect, first, alone, asks, long } = before); level = Math.max(level, before.level); state = 'over'; return; }
        if (deaf || voice < at.duckMs) return rest();
        state = 'over';
        if (!asks) ask(true);                           // she stays as low as she is until the answer or its limit
        else if (!wait) rest();                         // a long sound that her ear has already called no words
        return;
      }
      if (deaf || quiet) return;
      if (voice >= at.duckMs) volume(at.duck);
      if (first && voice >= at.firstStopMs) pause();
      if (voice >= at.stopMs && !asks) { pause(); ask(false); }
      else if (voice >= at.sureMs && asks === 1 && !wait) ask(false);
    },
    // her voice of this turn begins now: never over a sound of his that has begun, or that has just ended and that her ear has not explained yet
    begins() { if (free || deaf) return; if (state === 'sound') pause(); else if (state === 'over' && alone && wait) { pause(); hushed = null; } },
    // her ear's answer to a question; words count also when a newer question is out
    answer(k: number, say: Say) {
      if (state === 'cut' || state === 'quiet' || k > n || k < 1) return;
      if (free) { if (k === n && check) { if (say === 'echo') mirrored(); checked(say === 'echo'); } return; }
      if (say === 'words') return cut();
      if (k !== n || !wait) return;
      forget();
      if (say === 'back') { suspect = false; hushed = null; }   // a listening sound is his, not her echo
      if (say === 'echo') { mirrored(); rest(true); kept = []; return; }   // nothing of it goes in front of his next sound
      nothing();
    },
    // her turn is over: may his be asked for? (false: ready() says when)
    yours(): boolean {
      if (state === 'cut') return true;
      if (free) return !check;
      go(); free = true; hushed = null; suspect = false;
      if (state === 'quiet' && gone) { kept = gone.all; state = 'over'; level = 0; }
      gone = null;
      leak = Math.max(at.echo, leak / 2);
      if (state !== 'quiet' && level > 0 && (wait || !asks)) check = clock(at.stopMs + at.gapMs + at.waitMs, () => checked());
      else forget();
      return !check;
    },
    // his sound for his turn: all of it when he cut her off or has begun a sound that nothing has explained; else nothing. What follows starts new
    take(): ArrayBuffer[] {
      const mine = state === 'quiet' ? [] : kept;
      this.reset();
      return mine;
    },
    // the line dropped while he had the floor: his sound stays for his next turn. False: he had not, and all is as at the start
    hold(): boolean {
      const mine = state === 'cut' || (free ? state !== 'quiet' : state === 'sound' && paused && !deaf);
      if (!mine) { this.reset(); return false; }
      forget(); check?.(); check = null; go(); free = false; state = 'cut';              // go: the player may still wait, also with nothing in it
      return true;
    },
    // as at the start, her voice too; only the echo's share stays
    reset() { gone = word = null; forget(); check?.(); check = null; guard?.(); guard = undefined; if (ducked) hands.volume(1); if (paused) hands.resume(); kept = []; state = 'quiet'; voice = quiet = asks = 0; long = deaf = first = ducked = paused = free = suspect = false; hushed = null; back = -BACK_MS; },
    has: () => state === 'cut',
    // a sound of his that has begun, or has just ended, and that nobody has explained yet: long enough for a word, and no noise that goes on
    begun: () => (state === 'sound' || state === 'over') && !deaf && voice >= at.duckMs,
    holds: () => kept.length + (gone?.all.length ?? 0) + (word?.all.length ?? 0),   // frames of his sound in memory
  };
}
export type CutIn = ReturnType<typeof makeCutIn>;
