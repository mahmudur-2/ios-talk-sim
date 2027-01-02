// Her voice goes on when the phone's sound moves (phone.ts, roads.ts), on a made-up phone that plays: each sample that comes out is written down with its time, so
// a test sees what he hears. Her answer here is 4 s of sound in pieces of 0.2 s; each sample is its own number, and 0 in the pauses between her words.
//   node --test src/sound/goes-on.test.ts
/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import type { Clock, Piece } from '../talk/talk-line.ts';
import { BACK_MS, HOLES, NEAR_MS, STUCK_MS, goingBack, makePhoneSound } from './phone.ts';
import type { Native, NativeEvents } from './phone.ts';
import type { SoundEvent } from './port.ts';
import { AGAIN_MS, AWAY_MS, SETTLE_MS, TRIES } from './roads.ts';
import type { Facts, Road, Roads } from './roads.ts';

const RATE = 5_000, PIECE = RATE / 5, ALL = 4 * RATE;                     // 1,000 samples a piece
const pause = (i: number) => i % RATE >= 0.9 * RATE;                      // 0.1 s of quiet at the end of each second
const answer = Int16Array.from({ length: ALL }, (_, i) => (pause(i) ? 0 : i + 1));
const pieces: Piece[] = Array.from({ length: ALL / PIECE }, (_, n) => ({ turn: 7, id: 1, seq: n + 1, sampleRate: RATE, pcm: answer.slice(n * PIECE, (n + 1) * PIECE).buffer }));
const flush = () => new Promise((r) => setImmediate(r));

// the phone: an engine that runs or not, and a player that plays 20 ms each 20 ms. moveMs: how long a new engine takes
function phone(o: { ears?: boolean; roads?: Roads; moveMs?: number } = {}) {
  let t = 0, run = 0, ears = o.ears ?? false, road: Road = 'call', runs = false, paused = false, refuse = false;
  let queue: { turn: number; id: number; seq: number; left: Int16Array }[] = [];
  const waits: { at: number; f: () => void; on: boolean }[] = [], on: { [K in keyof NativeEvents]?: NativeEvents[K] } = {}, moves: string[] = [];
  const clock: Clock = (ms, f) => { const w = { at: t + ms, f, on: true }; waits.push(w); return () => { w.on = false; }; };
  const heard: { at: number; x: number }[] = [], out = () => (ears ? 'earbuds' : 'speaker') as 'earbuds' | 'speaker';
  const facts = (): Facts => ({ run, road, in: ears ? 'bluetooth' : 'phone', out: out(), rate: 48_000, channels: 1, processing: road === 'call', mode: 'standard', muted: false, delayMs: 10 });
  const lose = () => { const lost = queue; queue = []; lost.forEach(({ turn, id, seq }) => on.dropped?.({ turn, id, seq, why: 'the way changed', moved: true })); };
  const starts = (r: Road) => {
    if (refuse) return { ok: false, why: 'sound', detail: 'made-up refusal' } as const;
    road = r; run++; runs = true;
    return { ok: true, out: out(), clean: road === 'call', facts: facts() } as const;
  };
  const native: Native = {
    async open(r) { return starts(r); },
    async move(r) { moves.push(r); lose(); runs = false; await new Promise<void>((go) => { clock(o.moveMs ?? 600, go); }); return starts(r); },
    async ears() { return ears; }, roads: () => null,
    close() { runs = false; queue = []; }, mic() {}, volume() {},
    play(turn, id, seq, _rate, pcm) {
      if (!runs) return on.dropped?.({ turn, id, seq, why: 'the engine is not running', moved: true });
      queue.push({ turn, id, seq, left: new Int16Array(pcm.slice().buffer) });
    },
    halt() { queue = []; paused = false; }, pause() { paused = true; }, resume() { paused = false; },
    addListener(name, listener) { on[name] = listener; return { remove() {} }; },
  };
  const sound = makePhoneSound(native, clock, () => t), events: SoundEvent[] = [];
  sound.listen((e) => { events.push(e); if (e.type === 'taken') sound.close(); });   // as the talk does it
  const pass = async (ms: number) => {
    for (const end = t + ms; t < end;) {
      t += 20;
      for (let n = RATE / 50; n > 0 && runs && !paused && queue.length;) {
        const q = queue[0]!, now = q.left.subarray(0, n);
        now.forEach((x) => heard.push({ at: t, x }));
        q.left = q.left.subarray(now.length); n -= now.length;
        if (!q.left.length) { queue.shift(); on.ended?.({ turn: q.turn, id: q.id, seq: q.seq }); }
      }
      for (const w of waits.filter((x) => x.on && x.at <= t)) { w.on = false; w.f(); }
      await flush();
    }
  };
  return {
    sound, native, moves, pass, heard, events, now: () => t, refuse: (x: boolean) => { refuse = x; },
    stops: () => { runs = false; lose(); },                               // Apple stops the engine for a change of the way
    goes: (e: { ears?: boolean } = {}) => { ears = e.ears ?? ears; runs = true; on.way?.({ ...facts(), stopped: false }); },   // and it runs on, maybe with another way out
    dies: (e: { ears?: boolean } = {}) => { ears = e.ears ?? ears; runs = false; lose(); on.way?.({ ...facts(), stopped: true }); },
    unheard: () => { const lost = queue; queue = []; return () => lost.forEach(({ turn, id, seq }) => on.dropped?.({ turn, id, seq, why: 'the way changed', moved: true })); },   // the same, and it runs on at once; the word of it comes later
    away: (is: boolean, of?: number) => { if (is) { runs = false; lose(); } on.away?.({ on: is, run: of }); },
    late: (e: 'ended' | 'dropped', p: Piece) => (e === 'ended' ? on.ended?.({ turn: p.turn, id: p.id, seq: p.seq }) : on.dropped?.({ turn: p.turn, id: p.id, seq: p.seq, why: 'late', moved: true })),
    ended: () => events.flatMap((e) => (e.type === 'ended' ? [e.seq] : [])),
    async begin() { sound.roads?.(o.roads ?? { earbuds: 'plain', speaker: 'call' }); assert.ok((await sound.open(true)).ok); pieces.slice(0, 12).forEach((p) => sound.play(p)); } };
}
type Phone = ReturnType<typeof phone>;
// what he hears: her whole answer in order, each part that follows a break beginning a little before the place where she broke off. Gives the breaks: the
// silence in ms and how much was said twice
function whole(p: Phone) {
  const breaks: { silent: number; twice: number }[] = [], said = p.heard.filter((h) => h.x !== 0);
  let next = 1;
  for (const [i, { at, x }] of said.entries()) {
    const ahead = answer.subarray(Math.min(next, x) - 1, x - 1).every((v) => v === 0);
    if (x > next) assert.ok(ahead, `he missed the samples ${next} to ${x}`);
    if (x < next) breaks.push({ silent: at - said[i - 1]!.at, twice: (1000 * (next - x)) / RATE });
    next = x + 1;
  }
  assert.equal(said.at(-1)?.x, answer.findLast((v) => v !== 0), 'her last word is missing');
  assert.deepEqual(p.ended(), pieces.map((x) => x.seq), 'each piece has ended once, in order');
  return breaks;
}
const near = (b: { twice: number }) => b.twice <= BACK_MS && b.twice >= NEAR_MS - 110;   // the pause in which she begins is not counted: 0.1 s

test('his earbuds go out in the middle of her answer: she goes on over the phone a little before the word she was in, and nothing of it is lost', async () => {
  const p = phone({ ears: true });
  await p.begin(); await p.pass(1_500);
  p.stops(); await p.pass(200); p.goes({ ears: false });                  // Apple's engine is back after 0.2 s, on the loudspeaker; her road there is another one
  await p.pass(100); pieces.slice(12).forEach((x) => p.sound.play(x));    // and the rest of her answer comes meanwhile
  await p.pass(8_000);
  const [b, ...more] = whole(p);
  assert.ok(b && !more.length && near(b), JSON.stringify([b, more]));
  assert.ok(b.silent <= 200 + SETTLE_MS + 600 + 80, `silent for ${b.silent} ms`);
  assert.deepEqual(p.moves, ['call']);
  assert.ok(pause((p.heard.find((h) => h.at > 1_600)!.x || 1) - 1) || p.heard.find((h) => h.at > 1_600)!.x === 0, 'she begins in a pause between two words');
});

test('the same road for both ways: the phone goes on by itself, and she at once; a late word about the time before changes nothing', async () => {
  const p = phone({ roads: { earbuds: 'call', speaker: 'call' } });
  await p.begin(); pieces.slice(12).forEach((x) => p.sound.play(x)); await p.pass(1_500);
  p.stops(); await p.pass(200); p.goes({ ears: true });
  p.late('dropped', pieces[7]!); p.late('ended', pieces[8]!);
  await p.pass(8_000);
  const [b, ...more] = whole(p);
  assert.ok(b && !more.length && near(b) && b.silent <= 300, JSON.stringify([b, more]));
  assert.deepEqual(p.moves, []);
});

test('the engine dies and nobody says a word: a new one after a moment. It dies for good: a new one at once, also where both roads are call', async () => {
  const quiet = phone({ roads: { earbuds: 'call', speaker: 'call' } });
  await quiet.begin(); pieces.slice(12).forEach((x) => quiet.sound.play(x)); await quiet.pass(900);
  quiet.stops(); await quiet.pass(9_000);
  const [b] = whole(quiet);
  assert.ok(b && b.silent <= STUCK_MS + 700, JSON.stringify(b));
  assert.deepEqual(quiet.moves, ['call']);
  const dead = phone({ roads: { earbuds: 'call', speaker: 'call' } });
  await dead.begin(); pieces.slice(12).forEach((x) => dead.sound.play(x)); await dead.pass(900);
  dead.dies(); await dead.pass(9_000);
  assert.ok(whole(dead)[0]!.silent <= SETTLE_MS + 700);
  assert.deepEqual(dead.moves, ['call']);
});

test('a phone that gives no engine for a moment is asked again; only after all tries is the sound gone', async () => {
  const p = phone({ moveMs: 100 });
  await p.begin(); pieces.slice(12).forEach((x) => p.sound.play(x)); await p.pass(900);
  p.refuse(true); p.dies(); await p.pass(SETTLE_MS + 3 * (AGAIN_MS + 100)); p.refuse(false); await p.pass(9_000);
  assert.equal(whole(p).length, 1);
  assert.equal(p.events.some((e) => e.type === 'taken'), false);
  const gone = phone({ moveMs: 100 });
  await gone.begin(); await gone.pass(900);
  gone.refuse(true); gone.dies(); await gone.pass(SETTLE_MS + TRIES * (AGAIN_MS + 140) + 200);
  assert.deepEqual([gone.events.filter((e) => e.type === 'taken').length, gone.moves.length], [1, TRIES]);
});

test('a call rings in the middle of her answer, and he lets it ring: she goes on where she was. He takes it: the sound is gone', async () => {
  const p = phone();
  await p.begin(); pieces.slice(12).forEach((x) => p.sound.play(x)); await p.pass(1_500);
  p.away(true); await p.pass(20_000);
  assert.deepEqual([p.moves, p.events.filter((e) => e.type === 'away')], [[], [{ type: 'away', on: true }]], 'nothing starts over a call');
  p.away(false); await p.pass(8_000);
  const [b] = whole(p);
  assert.ok(b && near(b) && b.silent <= 20_000 + 700, JSON.stringify(b));
  assert.deepEqual([p.moves, p.events.filter((e) => e.type === 'away' || e.type === 'taken')], [['call'], [{ type: 'away', on: true }, { type: 'away', on: false }]]);
  const front = phone();                                                  // its end is never told, and he comes back to the app
  await front.begin(); pieces.slice(12).forEach((x) => front.sound.play(x)); await front.pass(1_500);
  front.sound.wake?.(); await front.pass(100);
  assert.deepEqual(front.moves, [], 'the app comes to the front in a talk that goes on: nothing moves');
  front.away(true); front.refuse(true); await front.pass(3_000); front.sound.wake?.(); await front.pass(6_000); front.refuse(false);
  assert.equal(front.events.some((e) => e.type === 'taken'), false, 'the call still has it: the limit decides');
  front.sound.wake?.(); await front.pass(8_000);
  assert.ok(near(whole(front)[0]!));
  const taken = phone();
  await taken.begin(); await taken.pass(500);
  taken.away(true); await taken.pass(AWAY_MS + 100);
  assert.equal(taken.events.filter((e) => e.type === 'taken').length, 1);
});

test('something else takes the sound in the moment in which a new engine is asked for. That engine runs: she goes on, no word of a return comes any more. It ran before that: she waits for the word', async () => {
  const p = phone({ ears: true });
  await p.begin(); pieces.slice(12).forEach((x) => p.sound.play(x)); await p.pass(1_500);
  p.dies({ ears: false }); await p.pass(SETTLE_MS + 40); p.away(true); await p.pass(9_000);
  assert.equal(whole(p).length, 1);
  assert.deepEqual(p.events.flatMap((e) => (e.type === 'away' ? [e.on ? 'away' : 'back'] : e.type === 'taken' ? ['taken'] : [])), ['away', 'back']);
  const q = phone({ ears: true });
  await q.begin(); pieces.slice(12).forEach((x) => q.sound.play(x)); await q.pass(1_500);
  q.dies({ ears: false }); await q.pass(SETTLE_MS + 40); q.away(true, 2); await q.pass(3_000);
  assert.deepEqual(q.events.flatMap((e) => (e.type === 'away' ? [e.on] : [])), [true]);
  q.away(false); await q.pass(9_000);
  assert.equal(whole(q).length, 1);
});

test('a piece of hers that is given in the moment in which the phone stops and starts again does not sound before those that come first', async () => {
  const p = phone({ roads: { earbuds: 'call', speaker: 'call' } });
  await p.begin(); await p.pass(1_500);
  const word = p.unheard(); p.sound.play(pieces[12]!); word(); p.goes(); pieces.slice(13).forEach((x) => p.sound.play(x));
  await p.pass(8_000);
  const [b, ...more] = whole(p);
  assert.ok(b && !more.length && near(b), JSON.stringify([b, more]));
});

test('he stops her while the sound moves: nothing of the old answer comes back, and what she says next begins at its start', async () => {
  const p = phone({ ears: true });
  await p.begin(); await p.pass(900);
  p.stops(); p.sound.halt(); await p.pass(200); p.goes({ ears: false }); await p.pass(100);
  p.sound.play({ ...pieces[15]!, turn: 8 });
  const before = p.heard.length; await p.pass(4_000);
  const said = p.heard.slice(before).map((h) => h.x);
  assert.deepEqual([said.length, said[0]], [PIECE, answer[15 * PIECE]]);
});

test('she is silent for him when the sound moves: she stays so on the new engine, and goes on when he is done', async () => {
  const p = phone({ ears: true });
  await p.begin(); pieces.slice(12).forEach((x) => p.sound.play(x)); await p.pass(1_500);
  p.sound.pause?.(); await p.pass(300); p.stops(); await p.pass(200); p.goes({ ears: false }); await p.pass(3_000);
  const n = p.heard.length;
  assert.ok(p.heard.at(-1)!.at <= 1_500);
  p.sound.resume?.(); await p.pass(8_000);
  assert.ok(p.heard.length > n);
  assert.ok(near(whole(p)[0]!));
});

test('where she begins again: the quietest spot before the place; the start, where nothing came before; never past the place itself', () => {
  const from = (past: Piece[], p: Piece, at: number) => new Int16Array(goingBack(past, p, at).buffer);
  assert.equal(from([], pieces[0]!, 0).length, PIECE, 'not begun yet: the whole piece');
  assert.equal(from([], pieces[0]!, 150).length, PIECE, 'and after 0.15 s of it too');
  const at = from(pieces.slice(0, 6), pieces[6]!, 100)[0]!;               // she was at 1.3 s; the pause is at 0.9 to 1.0 s
  assert.equal(at, 0);
  const all = Int16Array.from({ length: 3 * PIECE }, (_, i) => 1_000 + i), loud = [0, 1, 2].map((n) => ({ ...pieces[0]!, seq: n + 1, pcm: all.slice(n * PIECE, (n + 1) * PIECE).buffer }));
  assert.equal(from(loud.slice(0, 2), loud[2]!, 200)[0], 1_000, 'no pause at all: still whole words of it, from 0.6 s before at most 1.2 s');
});

test('a piece that comes too late in her sentence leaves one hole, and not one in each answer: from then on she begins that much later, sooner where enough of her is here, and after some good answers sooner again', async () => {
  const p = phone(); p.sound.roads?.({ earbuds: 'call', speaker: 'call' }); assert.ok((await p.sound.open(true)).ok);
  let turn = 100;
  // her answer in pieces of 0.2 s that come at these ms: when she begins, and each silence in the middle of it
  const says = async (...at: number[]) => {
    const from = p.now(), old = p.heard.length; turn++;
    for (const [i, ms] of at.entries()) { await p.pass(from + ms - p.now()); p.sound.play({ ...pieces[i]!, turn }); }
    await p.pass(1_500);
    const heard = p.heard.slice(old).map((h) => h.at - from - 20);
    assert.equal(heard.length, at.length * PIECE, 'all of it was heard');
    return [heard[0], ...heard.slice(1).flatMap((t, i) => (t - heard[i]! > 20 ? [t - heard[i]! - 20] : []))];
  };
  assert.deepEqual(await says(0, 100, 300), [0], 'on a good line she begins at once');
  assert.deepEqual(await says(0, 300), [0, 100], 'the hole: 0.1 s');
  assert.deepEqual(await says(0, 300), [100 + HOLES.more], 'and the next time there is none');
  assert.deepEqual(await says(0, 60), [60], 'she waits for her sound, not for the clock');
  for (let n = 3; n < HOLES.clean; n++) await says(0, 300);
  assert.deepEqual(await says(0, 200), [(100 + HOLES.more) / 2 + 10], 'the half of it, on the next 20 ms of this phone');
  await says(0, 900); assert.deepEqual(await says(0, 900), [HOLES.most, 900 - 200 - HOLES.most], 'never longer than that');
  // he stops her, or the sound moves, while she waits: nothing of her sounds, or all of it
  const old = p.heard.length; p.sound.play({ ...pieces[0]!, turn: 900 }); p.sound.halt(); await p.pass(1_000); assert.equal(p.heard.length, old);
  p.sound.play({ ...pieces[0]!, turn: 901 }); p.dies(); await p.pass(3_000); assert.equal(p.heard.length, old + PIECE);
});
