// The roads of his microphone (roads.ts, through phone.ts) against a made-up native piece and a clock that the test moves: which road a talk
// opens on, the move when earbuds come, the fall back to call, the limit on moves, and what a report may hold. Made-up data only.
//   node --test src/sound/roads.test.ts
/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import type { Clock } from '../talk/talk-line.ts';
import { makePhoneSound } from './phone.ts';
import type { Native, NativeEvents } from './phone.ts';
import type { SoundEvent } from './port.ts';
import { AGAIN_MS, MOVES, SETTLE_MS, START_MS, TRIES, parseRoads, reportOf } from './roads.ts';
import type { Facts, Road, Roads } from './roads.ts';
import { shareSound } from './share.ts';

const PLAIN: Roads = { earbuds: 'plain', speaker: 'call' };
const flush = () => new Promise((r) => setImmediate(r));

// refuse: the roads that do not start; ears: earbuds are there; kept: what the phone kept from before
function world(o: { ears?: boolean; kept?: string | null; refuse?: Road[]; studio?: boolean; slow?: boolean } = {}) {
  let t = 0, run = 0, ears = o.ears ?? false, road: Road = 'call', kept = o.kept ?? null, hold: (() => void) | null = null;
  const waits: { at: number; f: () => void; on: boolean }[] = [], calls: string[] = [], on: { [K in keyof NativeEvents]?: NativeEvents[K] } = {}, refuse = o.refuse ?? [];
  const told: boolean[] = [];   // what the native piece was told about her way out, for each opening and move
  const clock: Clock = (ms, f) => { const w = { at: t + ms, f, on: true }; waits.push(w); return () => { w.on = false; }; };
  const facts = (): Facts => ({ run, road, in: ears && road !== 'phone' ? 'bluetooth' : 'phone', out: ears ? 'earbuds' : 'speaker', rate: road === 'call' ? 24_000 : 48_000, channels: 1, processing: road === 'call', mode: 'standard', muted: false, delayMs: 12.4 });
  const start = (r: Road) => {
    if (refuse.includes(r)) return { ok: false, why: 'sound', detail: 'made-up refusal' } as const;
    road = r === 'studio' && !o.studio ? 'plain' : r; run++;
    return { ok: true, out: ears ? 'earbuds' : 'speaker', clean: road === 'call', facts: facts() } as const;
  };
  const native: Native = {
    async open(r, buds) { calls.push(`open ${r}`); told.push(buds); return start(r); },
    async move(r, buds) { calls.push(`move ${r}`); told.push(buds); if (o.slow) await new Promise<void>((go) => { hold = go; }); return start(r); },
    async ears() { calls.push('ears'); return ears; },
    roads(keep) { if (keep !== null) { kept = keep; calls.push('keep'); } return kept; },
    close() { calls.push('close'); }, mic() {}, play() {}, halt() {}, volume() {}, pause() {}, resume() {},
    addListener(name, listener) { on[name] = listener; return { remove() {} }; },
  };
  const sound = makePhoneSound(native, clock, () => t), events: SoundEvent[] = [];
  sound.listen((e) => events.push(e));
  const pass = async (ms: number) => {
    for (const end = t + ms; t < end;) { t += 20; for (const w of waits.filter((x) => x.on && x.at <= t)) { w.on = false; w.f(); } await flush(); }
  };
  return { sound, calls, told, out: (lost: boolean) => on.out?.({ out: 'speaker', lost }), events, pass, refuse,
    go: () => hold?.(), kept: () => kept,
    way: (e: { ears?: boolean; stopped?: boolean } = {}) => { ears = e.ears ?? ears; on.way?.({ ...facts(), stopped: e.stopped === true }); },
    first: (live: boolean, muted = false, n = run) => on.first?.({ run: n, live, muted }),
    mics: () => events.flatMap((e) => (e.type === 'mic' ? [e.report] : [])),
    moves: () => calls.filter((c) => c.startsWith('move')),
    async open(roads: Roads | null = PLAIN) { sound.roads?.(roads); const r = await sound.open(true); assert.ok(r.ok, 'the talk did not open'); return r.mic; } };
}

test('her word on the roads: known roads as they are; a way out missing or unknown: call; no word at all: none', () => {
  assert.deepEqual(parseRoads({ earbuds: 'studio', speaker: 'phone' }), { earbuds: 'studio', speaker: 'phone' });
  assert.deepEqual(parseRoads({ earbuds: 'tin can', more: 1 }), { earbuds: 'call', speaker: 'call' });
  for (const v of [undefined, null, 'plain', 7, ['plain']]) assert.equal(parseRoads(v), null);
});

test('no word of hers, or call for both: the phone opens as it always did, is asked nothing before, and never gets a new engine', async () => {
  for (const roads of [null, { earbuds: 'call', speaker: 'call' } as const]) {
    const w = world({ ears: false }), mic = await w.open(roads);
    assert.deepEqual([mic?.road, mic?.asked, mic?.fell, mic?.processing], ['call', 'call', null, true]);
    w.way({ ears: true }); w.first(false);
    await w.pass(2 * START_MS);
    assert.deepEqual(w.calls, ['open call'], 'something else was asked of the phone');
    assert.deepEqual(w.mics().map((r) => [r.road, r.in, r.out]), [['call', 'bluetooth', 'earbuds']], 'the change of the way out is reported once');
  }
});

test('a talk opens at once on the road of its way out', async () => {
  const buds = world({ ears: true }), a = await buds.open();
  assert.deepEqual(a, { road: 'plain', asked: 'plain', fell: null, in: 'bluetooth', out: 'earbuds', rate: 48_000, channels: 1, processing: false, mode: 'standard', muted: false, delayMs: 12 });
  buds.first(true); await buds.pass(2 * START_MS);
  assert.deepEqual(buds.calls, ['keep', 'ears', 'open plain']);
  const loud = world(), b = await loud.open();
  await loud.pass(2 * START_MS);
  assert.deepEqual([b?.road, loud.calls], ['call', ['keep', 'ears', 'open call']]);
});

test('before her line has spoken a talk takes the roads kept from the last time; her word in a talk waits for the next one, but call holds at once', async () => {
  const w = world({ ears: true, kept: JSON.stringify(PLAIN) });
  assert.ok((await w.sound.open(true)).ok);
  w.first(true);
  assert.deepEqual(w.calls, ['ears', 'open plain']);
  w.sound.roads?.({ earbuds: 'phone', speaker: 'call' });
  await w.pass(2000);
  assert.deepEqual(w.moves(), [], 'the talk jumped to another road');
  assert.deepEqual(JSON.parse(w.kept()!), { earbuds: 'phone', speaker: 'call' });
  w.sound.roads?.(null);                               // an older server
  await w.pass(2000);
  assert.deepEqual(w.moves(), ['move call']);
  assert.deepEqual([w.mics().at(-1)?.road, w.mics().at(-1)?.fell], ['call', null]);
  const bad = world({ ears: true, kept: '{not json' });
  assert.ok((await bad.sound.open(true)).ok);
  assert.deepEqual(bad.calls, ['open call']);
});

test('earbuds come in a talk: one new engine on their road after the changes have settled, and one report', async () => {
  const w = world();
  await w.open();
  w.way({ ears: true }); await w.pass(200); w.way({ ears: true }); await w.pass(SETTLE_MS - 40);
  assert.deepEqual(w.moves(), [], 'it did not wait for quiet');
  await w.pass(60);
  assert.deepEqual(w.moves(), ['move plain']);
  w.first(true); w.way(); await w.pass(2 * START_MS);
  assert.deepEqual(w.moves(), ['move plain'], 'its own change of the way made it move again');
  assert.deepEqual(w.mics().map((r) => [r.road, r.out]), [['plain', 'earbuds']]);
});

test('he chooses the loudspeaker by hand while his earbuds stay connected: call, and it stays there', async () => {
  const w = world({ ears: true }); await w.open();
  w.first(true); w.way({ ears: false }); await w.pass(1000);
  assert.deepEqual([w.moves(), w.mics().at(-1)?.out], [['move call'], 'speaker']);
  w.way(); await w.pass(2 * START_MS);
  assert.deepEqual(w.moves(), ['move call']);
});

test('the native piece is told when her voice must come out of the earbuds, also for the way back to call; never when both ways are call', async () => {
  const w = world({ ears: true, refuse: ['phone'] }); await w.open({ earbuds: 'phone', speaker: 'call' });
  assert.deepEqual([w.calls.slice(2), w.told, w.moves()], [['open phone', 'open call'], [true, true], []]);
  const came = world(); await came.open();
  came.way({ ears: true }); await came.pass(1000); came.way({ ears: false }); await came.pass(1000);
  assert.deepEqual([came.moves(), came.told], [['move plain', 'move call'], [false, true, false]]);
  const never = world({ ears: true }); await never.open({ earbuds: 'call', speaker: 'call' });
  assert.deepEqual(never.told, [false]);
});

test('the same road for both ways: other devices still get a new engine; the same devices do not', async () => {
  const w = world(); await w.open({ earbuds: 'plain', speaker: 'plain' });
  w.first(true); w.way(); await w.pass(1000);
  assert.deepEqual(w.moves(), []);
  w.way({ ears: true }); await w.pass(1000);
  assert.deepEqual(w.moves(), ['move plain']);
});

test('only zeros on a new road: back to call once, with the reason, also when earbuds go and come after it; a muted microphone is no fault', async () => {
  const w = world({ ears: true }); await w.open();
  w.first(false, true); await w.pass(2 * START_MS);
  assert.deepEqual(w.moves(), [], 'muted was taken for a dead road');
  w.first(false, false, 99); await flush();
  assert.deepEqual(w.moves(), [], 'the word was about another engine');
  w.first(false); await w.pass(100);
  assert.deepEqual(w.moves(), ['move call']);
  assert.deepEqual(w.mics().map((r) => [r.road, r.asked, r.fell]), [['call', 'plain', 'zeros']]);
  w.way({ ears: false }); await w.pass(1000); w.way({ ears: true }); await w.pass(1000);
  assert.deepEqual(w.moves(), ['move call']);
});

test('no sound at all from a new road: back to call after START_MS; not when its first sound came before the opening had answered', async () => {
  const w = world({ ears: true }); await w.open();
  await w.pass(START_MS - 100);
  assert.deepEqual(w.moves(), []);
  await w.pass(200);
  assert.deepEqual([w.moves(), w.mics().at(-1)?.fell], [['move call'], 'silent']);
  const quick = world({ ears: true });
  quick.sound.roads?.(PLAIN);
  const opening = quick.sound.open(true);
  quick.first(true, false, 1);
  await opening; await quick.pass(2 * START_MS);
  assert.deepEqual(quick.moves(), []);
});

test('a road that does not start: call at once, at the opening and in a talk; when call does not start either, the sound is gone', async () => {
  const w = world({ ears: true, refuse: ['plain'] }), mic = await w.open();
  assert.deepEqual([w.calls.slice(1), mic?.road, mic?.asked, mic?.fell], [['ears', 'open plain', 'open call'], 'call', 'plain', 'start']);
  const later = world({ refuse: ['plain'] }); await later.open();
  later.way({ ears: true }); await later.pass(1000);
  assert.deepEqual([later.moves(), later.mics().at(-1)?.fell], [['move plain', 'move call'], 'start']);
  const none = world(); await none.open();
  none.refuse.push('plain', 'call');
  none.way({ ears: true }); await none.pass(SETTLE_MS + (TRIES - 1) * AGAIN_MS - 100);
  assert.equal(none.events.filter((e) => e.type === 'taken').length, 0, 'it is asked for again before that');
  await none.pass(200);
  assert.deepEqual([none.events.filter((e) => e.type === 'taken').length, none.moves()], [1, ['move plain', ...Array(TRIES).fill('move call')]]);
});

test('an engine that stopped and could not go on gets a new one; more than MOVES in 10 s: call, and nothing moves any more', async () => {
  const w = world({ ears: true }); await w.open();
  for (let i = 0; i <= MOVES; i++) { w.way({ stopped: true }); await w.pass(SETTLE_MS + 100); }
  await w.pass(2 * START_MS);
  assert.deepEqual(w.moves(), [...Array(MOVES).fill('move plain'), 'move call']);
  assert.equal(w.mics().at(-1)?.fell, 'restarts');
  const slow = world({ ears: true }); await slow.open(); slow.first(true);
  for (let i = 0; i < 6; i++) { slow.way({ stopped: true }); await slow.pass(4000); slow.first(true); }
  assert.deepEqual(slow.moves(), Array(6).fill('move plain'), 'moves far apart are no loop');
});

test('studio that the earbuds do not have: plain, said so, and not tried again', async () => {
  const w = world({ ears: true }), mic = await w.open({ earbuds: 'studio', speaker: 'call' });
  w.first(true); w.way(); await w.pass(1000);
  assert.deepEqual([mic?.road, mic?.asked, mic?.fell, w.moves()], ['plain', 'studio', 'unsupported', []]);
  const has = await world({ ears: true, studio: true }).open({ earbuds: 'studio', speaker: 'call' });
  assert.deepEqual([has?.road, has?.fell], ['studio', null]);
});

test('the talk closes while a new engine starts: nothing of it reaches the next talk', async () => {
  const w = world({ slow: true }); await w.open();
  w.way({ ears: true }); await w.pass(SETTLE_MS + 40);
  assert.deepEqual(w.moves(), ['move plain']);
  w.sound.close(); w.go(); await w.pass(2 * START_MS);
  assert.deepEqual([w.mics(), w.moves(), w.events], [[], ['move plain'], []]);
});

// before: the talk closed, for her sound was never to jump to the loudspeaker. He wants her to go on, as a phone call does
test('the earbuds go away while a new engine starts for them: the talk goes on, and the next engine is on the loudspeaker\'s road', async () => {
  const w = world({ slow: true }); await w.open();
  w.way({ ears: true }); await w.pass(SETTLE_MS + 40);
  w.out(true); w.way({ ears: false }); w.go(); await w.pass(SETTLE_MS + 40);
  assert.deepEqual(w.moves(), ['move plain', 'move call']);
  w.go(); await w.pass(2 * START_MS);
  assert.deepEqual([w.moves(), w.mics().at(-1)?.road, w.events.some((e) => e.type === 'taken')], [['move plain', 'move call'], 'call', false]);
});

test('a voice note opens on call, whatever her roads are, and its changes move nothing', async () => {
  const w = world({ ears: true }), share = shareSound(w.sound), note = share.port('note'), talk = share.port('talk');
  talk.roads?.({ earbuds: 'plain', speaker: 'plain' });
  assert.ok((await note.open()).ok);
  w.way({ ears: false }); w.first(false); await w.pass(2 * START_MS);
  assert.deepEqual(w.calls, ['keep', 'open call']);
  note.close();
  assert.equal((await talk.open(true)).ok && w.calls.at(-1), 'open plain');
});

test('a report holds numbers and fixed words only: no name of a device gets through', () => {
  const r = reportOf({ run: 1, road: 'plain', in: "Made-up's Earbuds", out: "Made-up's Earbuds", rate: NaN, channels: 2, processing: false, mode: 'new mode', muted: false, delayMs: 7.6 }, 'plain', null);
  assert.deepEqual(r, { road: 'plain', asked: 'plain', fell: null, in: 'other', out: 'unknown', rate: 0, channels: 2, processing: false, mode: 'other', muted: false, delayMs: 8 });
});
