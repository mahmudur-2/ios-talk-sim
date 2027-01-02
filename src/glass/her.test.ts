// The seam between her and the screens (her.ts, home/says.ts, look/places.ts, look/words.ts), on the real talk core with a scripted line. Made-up data only.
//   node --test src/glass/her.test.ts
/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import type { Held, Thing } from '../contract/things.ts';
import { page } from '../look/measures.ts';
import { closedTo, OPENS } from '../look/places.ts';
import { ABOUT, CLOSED, FIRST_LINES, HOME, NOTES, TEACH } from '../look/words.ts';
import { makePhoneOutside } from '../outside/phone.ts';
import type { Outside } from '../outside/port.ts';
import type { Door } from '../shell/shell.ts';
import type { Sound } from '../sound/port.ts';
import type { LineSocket } from '../talk/talk-line.ts';
import { atoms, handlesOf, plain } from './handles.ts';
import { herName, makeHer, wayBackOf } from './her.ts';
import type { Her, Keeps, Now } from './her.ts';
import { homeSays } from './home/says.ts';

const DOOR: Door = { address: 'https://door.example', clientId: 'made-up-id.access', clientSecret: 'made-up-secret' }, wait = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const all: Her[] = [];
test.afterEach(() => { all.splice(0).forEach((h) => h.close()); });              // no line of a made-up door goes on trying
function rig(o: { door?: Door | null | 'locked'; kept?: Record<string, unknown>; awayMs?: number; held?: Held; saves?: () => Promise<void>; mute?: boolean; opens?: readonly string[]; front?: boolean; takesAnyway?: boolean; outside?: Outside } = {}) {
  const socks: (LineSocket & { sent: { type: string; text?: string }[] })[] = [], kept: Record<string, unknown> = { ...o.kept }, saved: Door[] = [], acts: unknown[] = [];
  const one = <T,>(k: string, none: T) => ({ read: () => (kept[k] as T) ?? none, write: (v: T) => { kept[k] = v; } });
  const keeps: Keeps = { door: { read: async () => { if (o.door === 'locked') throw new Error('locked'); return o.door === undefined ? DOOR : o.door; }, save: async (d) => { await o.saves?.(); saved.push(d); } }, words: one('words', ''), owes: one('owes', false), opened: one('opened', false), since: one('since', 0) };
  const sound: Sound = { open: async () => ({ ok: true, out: 'speaker' }), close() {}, mic() {}, play() {}, halt() {}, listen: () => () => {} };
  let held = o.held ?? { says: null, things: [] }; const eyes = new Set<(h: Held) => void>();
  const her = makeHer({
    name: 'Her', keeps, sound, outside: o.outside ?? { take: () => false, listen: () => () => {} }, awayMs: o.awayMs ?? 60_000, mute: o.mute ?? true, opens: o.opens, front: o.front, takesAnyway: o.takesAnyway,
    connect: () => { const s = { binaryType: '', onopen: null, onmessage: null, onerror: null, onclose: null, sent: [], send(d: unknown) { if (typeof d === 'string') s.sent.push(JSON.parse(d)); }, close() { s.onclose?.({}); } } as unknown as (typeof socks)[number]; socks.push(s); return s; },
    side: { now: () => held, watch: (f) => { eyes.add(f); return () => { eyes.delete(f); }; }, act: (a) => acts.push(a) },
  });
  const seen: Now[] = [];
  her.watch((n) => seen.push(n));
  all.push(her);
  const say = (j: object) => socks.at(-1)?.onmessage?.({ data: JSON.stringify(j) });
  return { her, socks, kept, saved, acts, seen, say, up: (abilities: string[] = ['history']) => { socks.at(-1)?.onopen?.(); say({ type: 'hello', abilities }); }, drop: () => socks.at(-1)?.onclose?.({ reason: '' }), holds: (h: Held) => { held = h; eyes.forEach((f) => f(h)); } };
}
const asks = { his: { id: '12', who: 'his', text: 'which tent', at: 1 }, her: { id: '12a', who: 'her', text: 'Later.', at: 2 }, alone: { id: '13a', who: 'her', text: 'Take the lighter one.', at: 3 } };

test('her door: being read, never given, not given back by the phone, there; the screens hear of each', async () => {
  assert.equal(rig().her.now().door, 'reading');
  const none = rig({ door: null }), locked = rig({ door: 'locked' }), there = rig();
  await wait();
  assert.deepEqual([none, locked, there].map((r) => r.her.now().door), ['none', 'unread', 'kept']);
  assert.deepEqual([none, locked].map((r) => homeSays(r.her.now())?.text), [HOME.noDoor, ABOUT.notRead]);
  assert.equal(homeSays(none.her.now())?.door, true, 'its handle leads to her door');
});

test('giving her address: what is wrong is said, the keychain that fails is said, and a door that is kept opens the line at once', async () => {
  const r = rig({ door: null });
  await wait();
  assert.equal(await r.her.keepDoor({ ...DOOR, address: 'http://door.example' }), 'address');
  assert.equal(await r.her.keepDoor({ ...DOOR, clientSecret: ' ' }), 'key');
  assert.equal(await r.her.keepDoor({ ...DOOR, clientId: `  ${DOOR.clientId} ` }), 'kept');
  assert.deepEqual([r.saved, r.her.now().door, r.socks.length], [[DOOR], 'kept', 1]);
  const f = rig({ door: null, saves: async () => { throw new Error('no'); } });
  await wait();
  assert.equal(await f.her.keepDoor(DOOR), 'phone');
  assert.equal(f.her.now().door, 'none');
});

// the phone's piece as it is (modules/outside): one mark, set by a press and there until it is taken, and a word to the app that runs
const presses = () => { let mark = false, on = () => {}; return { press: () => { mark = true; on(); }, outside: makePhoneOutside({ take: () => { const was = mark; mark = false; return was; }, addListener: (_, f) => { on = f; return { remove() {} }; } }) }; };

test('a press from outside that finds no way to her is forgotten: her ear does not open by it when he gives her door. With a way to her it acts as before, at a start too', async () => {
  for (const door of [null, 'locked'] as const) for (const when of ['it starts the app', 'the app runs', 'the phone puts her door away']) {
    const p = presses(), r = rig({ door, outside: p.outside, saves: async () => { if (when === 'the phone puts her door away') p.press(); } });
    if (when === 'it starts the app') p.press();
    await wait();
    if (when === 'the app runs') p.press();
    assert.equal(await r.her.keepDoor(DOOR), 'kept');
    await wait();
    assert.deepEqual([r.her.now().door, r.her.now().open], ['kept', false], `${door}, ${when}`);
    p.press();
    assert.equal(r.her.now().open, true, 'his next one is a wish of that moment');
  }
  for (const starts of [true, false]) {
    const p = presses(), r = rig({ outside: p.outside });
    if (starts) p.press();
    assert.deepEqual([r.her.now().door, r.her.now().open], ['reading', false], 'her door is read first');
    await wait();
    assert.deepEqual([r.her.now().door, r.her.now().open], ['kept', starts]);
    if (!starts) { p.press(); assert.equal(r.her.now().open, true); }
  }
});

test('what she names is all that opens: a closed place opens the moment she names it, and Teach is never closed', async () => {
  const r = rig();
  await wait();
  assert.deepEqual(closedTo(r.her.now().can), ['think', 'see', 'make']);
  r.up(['talk', 'see']);
  assert.deepEqual([r.her.now().home, closedTo(r.her.now().can)], ['open', ['think', 'make']]);
  assert.deepEqual(Object.keys(CLOSED).sort(), ['make', 'see', 'think']);
});

test('whatever her side names, this build opens only what stands on its own list: with everything named, every place is closed and nothing half-built shows', async () => {
  const every = ['talk', 'history', 'holds', 'think', 'see', 'make', 'minds', 'note', 'push', 'ring', 'toss', 'late', 'explain', 'something of a later day'];
  const r = rig({ opens: OPENS });
  await wait(); r.up(every);
  assert.deepEqual([...r.her.now().can].sort(), ['history', 'talk']);
  assert.deepEqual(closedTo(r.her.now().can), ['think', 'see', 'make']);
  assert.equal(homeSays(r.her.now()), null, 'nor does she say what she holds');
  r.say({ type: 'hello', abilities: ['history'] });
  assert.deepEqual(r.her.now().can, ['history'], 'the list opens nothing that she does not name');
  assert.deepEqual([...OPENS], ['talk', 'history']);
  assert.match(fs.readFileSync('App.tsx', 'utf8'), /makeHer\(\{[\s\S]*\bopens: OPENS\b[\s\S]*\}\);/, 'and the app gives its list');
});

test('nothing says too early that she cannot do it yet: with a way home she has a breath from the start, once, to name what this build can open; without one nothing is waited for', async () => {
  const none = rig({ door: null }), locked = rig({ door: 'locked' }), sleeps = rig({ kept: { opened: true } }), quick = rig(), built = rig({ opens: OPENS }), all = 'talk think see make', own = 'talk history', unsure = () => [none, locked, sleeps, quick, built].map((r) => r.her.now().unsure.join(' '));
  assert.deepEqual(unsure(), [all, all, all, all, own], 'her door is being read; a build that opens no place says from the start that they are closed');
  await wait();
  assert.deepEqual(unsure(), ['', '', all, all, own]);
  quick.up(['talk', 'see']); built.up(['talk', 'see']);
  assert.deepEqual([quick, built].map((r) => r.her.now().unsure), [[], []]);
  assert.ok(!quick.seen.some((n) => !n.unsure.includes('see') && closedTo(n.can).includes('see')), 'a home that answers quickly: See never says that it is closed');
  assert.ok(!built.seen.some((n) => !n.unsure.includes('talk') && !n.can.includes('talk')), 'nor does Teach say that she can do nothing');
  await wait(page.unsureMs + 20);
  assert.deepEqual(sleeps.seen.at(-1)!.unsure, [], 'the breath is over, and the screens hear of it');
  sleeps.her.front(false); sleeps.her.front(true); sleeps.drop();
  assert.deepEqual(sleeps.her.now().unsure, [], 'and it does not begin again when he comes back');
});

test('home does not answer: after a while she says so and rests; the first answer ends it. A door that never opened yet may be a wrong address, and that note stays', async () => {
  const r = rig({ awayMs: 20, kept: { opened: true } });
  await wait(40);
  assert.deepEqual([r.her.now().away, homeSays(r.her.now())?.text], [true, HOME.away]);
  r.up();
  assert.deepEqual([r.her.now().away, r.her.now().home], [false, 'open']);
  r.drop(); await wait(40);
  assert.equal(r.her.now().away, true);
  r.her.touch(); await wait();
  assert.deepEqual([r.her.now().open, r.her.now().note], [true, HOME.away], 'in an open talk she says it too: nothing he says now goes anywhere');
  r.up();
  assert.equal(r.her.now().note, '');
  const keeps = rig({ awayMs: 5, kept: { opened: true }, takesAnyway: true });
  await wait(20); keeps.her.touch(); await wait();
  assert.deepEqual([keeps.her.now().open, keeps.her.now().note], [true, ''], 'where the phone keeps his words, it is no obstacle');
  const n = rig({ awayMs: 5 });
  await wait(); n.drop(); await wait(600); n.drop(); await wait(10);
  assert.equal(homeSays(n.her.now())?.text, NOTES.N17, 'twice it did not open, and it never has');
  assert.equal(n.kept.opened, undefined);
});

test('his words that she does not have are kept: while he writes, after a send that did not go out, and until the line has taken them', async () => {
  const r = rig();
  await wait();
  r.her.draft('Is the oven off?');
  assert.deepEqual([r.kept.words, r.her.now().draft], ['Is the oven off?', 'Is the oven off?']);
  assert.equal(r.her.write(r.her.now().draft), false, 'the line is not open');
  assert.deepEqual([r.her.now().draft, r.her.now().note], ['Is the oven off?', NOTES.N16]);
  r.up();
  assert.equal(r.her.write(r.her.now().draft), true);
  assert.equal(r.kept.words, '');
  r.say({ type: 'state', state: 'listening' });
  r.drop();                                                                // before she said them back
  assert.deepEqual([r.kept.words, r.her.now().draft], ['Is the oven off?', 'Is the oven off?']);
  assert.equal(r.her.now().note, NOTES.N19, 'they are back in the field, and she asks him to send them, not to talk');
  assert.equal(rig({ kept: { words: 'from yesterday' } }).her.now().draft, 'from yesterday');
});
test('he writes into an open talk with her ear shut: the talk stays open and her ear shut, and a line that comes back stands before what he has begun to write since', async () => {
  const r = rig();
  await wait(); r.up();
  r.her.touch(); await wait();
  r.say({ type: 'state', state: 'listening' });
  r.her.ear!(false);
  r.say({ type: 'error', code: 'empty' }); r.say({ type: 'state', state: 'idle' });
  r.her.writes(true);
  r.her.draft('Is the oven off?');
  assert.equal(r.her.write(r.her.now().draft), true);
  assert.deepEqual([r.her.now().open, r.her.now().ear, r.her.now().draft, r.her.now().note], [true, 'shut', '', '']);
  r.say({ type: 'state', state: 'listening' });
  assert.deepEqual(r.socks[0].sent.at(-1), { type: 'heard', text: 'Is the oven off?', final: true, ear: 'keyboard' });
  r.her.draft('And the');
  r.drop();                                                                // before she said it back
  assert.deepEqual([r.her.now().draft, r.kept.words, r.her.now().open, r.her.now().ear], ['Is the oven off?\nAnd the', 'Is the oven off?\nAnd the', true, 'shut']);
});
// before: she heard on while he wrote, his silence ended no talk for five minutes, and no sign of all that stood on the glass (the rule and its other tests: talk.ts, talk.test.ts)
test('he takes the pen in a talk: her ear is shut and the glass can show it, the talk stays open, and she listens anew when the line has gone', async () => {
  const r = rig();
  await wait(); r.up();
  r.her.touch(); await wait();
  r.say({ type: 'state', state: 'listening' });
  r.her.writes(true);
  assert.deepEqual([r.her.now().open, r.her.now().ear, r.socks[0].sent.at(-1)], [true, 'shut', { type: 'end' }], 'as when he shuts it himself: what he has said by then is his turn');
  r.say({ type: 'error', code: 'empty' }); r.say({ type: 'state', state: 'idle' });
  r.her.writes(false);
  assert.deepEqual([r.her.now().ear, r.socks[0].sent.at(-1)?.type], ['open', 'start']);
});

// before: "while she listens the talk ends". That threw away what he had just said, and nothing said so; a second touch means "I am done", as in every
// build before this one. The talk ends by the end sign, after eight quiet seconds, or by his word
test('a touch on her: at rest she listens, while she listens he is done and she answers, while she thinks or speaks she stops and listens; a touch before the door is read counts once', async () => {
  const r = rig();
  r.her.touch();
  await wait(); r.up(); await wait();
  assert.deepEqual([r.her.now().open, r.socks[0].sent.filter((j) => j.type === 'start').length], [true, 1]);
  r.say({ type: 'state', state: 'listening' });
  r.say({ type: 'heard', text: 'how is the kiln' }); r.say({ type: 'state', state: 'thinking' });
  r.her.touch();
  assert.deepEqual([r.her.now().open, r.her.now().state, r.socks[0].sent.at(-1)?.type], [true, 'idle', 'stop']);
  r.say({ type: 'done' });
  r.say({ type: 'state', state: 'listening' });
  r.her.touch();
  assert.deepEqual([r.her.now().open, r.socks[0].sent.at(-1)?.type], [true, 'end'], 'his turn is over, and what he said is hers');
  r.say({ type: 'heard', text: 'and the glaze' }); r.say({ type: 'state', state: 'thinking' });
  assert.deepEqual([r.her.now().his, r.her.now().state], ['and the glaze', 'thinking']);
  r.her.end();
  assert.equal(r.her.now().open, false);
});

test('the three facts beside her five words: a talk is open, her ear is shut, she thinks on; a build without mute says so', async () => {
  const r = rig();
  await wait(); r.up();
  assert.deepEqual([r.her.now().open, r.her.now().ear, r.her.now().thinksOn], [false, 'open', false]);
  r.her.touch(); await wait();
  r.say({ type: 'state', state: 'listening' });
  r.her.ear?.(false);
  assert.deepEqual([r.her.now().open, r.her.now().ear], [true, 'shut']);
  r.say({ type: 'heard', text: 'think about the tents' }); r.say({ type: 'state', state: 'thinking' }); r.say({ type: 'sentence', id: 1, text: 'Later.', filler: false }); r.say({ type: 'done', deepPending: true });
  assert.equal(r.her.now().thinksOn, true);
  const n = rig({ mute: false });
  assert.deepEqual([n.her.now().ear, n.her.ear], ['none', undefined]);
});

test('"I have something to tell you" is said only when a thought she went on with began on this phone and the newest entry is hers alone; his next word anywhere ends it', async () => {
  const r = rig();
  await wait(); r.up();
  r.say({ type: 'history', lines: [asks.his, asks.her, asks.alone], more: false });
  assert.equal(r.her.now().news, false, 'nothing was promised on this phone');
  r.her.touch(); await wait();
  r.say({ type: 'state', state: 'listening' }); r.say({ type: 'heard', text: 'which tent' }); r.say({ type: 'state', state: 'thinking' }); r.say({ type: 'sentence', id: 1, text: 'Later.', filler: false }); r.say({ type: 'done', deepPending: true });
  assert.equal(r.kept.owes, true, 'kept, for the day the app starts anew');
  r.her.end();
  const later = rig({ kept: r.kept });
  await wait(); later.up();
  later.say({ type: 'history', lines: [asks.his, asks.her], more: false });
  assert.equal(later.her.now().news, false, 'the answer to his own line is not it');
  later.drop(); await wait(550); later.up();
  later.say({ type: 'history', lines: [asks.his, asks.her, asks.alone], more: false });
  assert.deepEqual([later.her.now().news, homeSays(later.her.now())?.text], [true, HOME.news]);
  later.her.touch(); await wait();
  later.say({ type: 'state', state: 'listening' }); later.say({ type: 'heard', text: 'tell me' });
  assert.deepEqual([later.her.now().news, later.kept.owes], [false, false]);
});

test('an answer that comes while a talk is open stays until he has had it before him at rest: only then does his next word end it; a second one does not take its place, and an app that starts anew still knows of it', async () => {
  const r = rig(), late = (text: string) => r.say({ type: 'late', id: 7, replyTo: 7, text }), says = () => homeSays(r.her.now())?.text, word = (text: string) => { r.say({ type: 'state', state: 'listening' }); r.say({ type: 'heard', text }); };
  await wait(); r.up();
  r.her.touch(); await wait();
  word('which tent'); r.say({ type: 'sentence', id: 1, text: 'Later.', filler: false }); r.say({ type: 'done', deepPending: true });
  late('Take the lighter one.');
  word('and the glaze'); r.say({ type: 'sentence', id: 1, text: 'It is dry.', filler: false }); r.say({ type: 'done' });
  assert.deepEqual([says(), r.kept.owes], ['Take the lighter one.', true], 'he has not seen it');
  late('And the kiln was fired twice.');
  r.her.end(); r.say({ type: 'done' });
  assert.equal(says(), 'Take the lighter one.\nAnd the kiln was fired twice.');
  r.her.saw();                                                             // Home has shown it, whole
  assert.deepEqual([says(), r.kept.owes], ['Take the lighter one.\nAnd the kiln was fired twice.', false], 'it stays until he speaks');
  r.her.touch(); await wait();
  word('good');
  assert.equal(r.her.now().late, '');
  r.her.front(false); late('One more.'); r.her.saw();
  assert.equal(r.kept.owes, true, 'nobody sees a screen that is not in front');
});

// in a talk over the loudspeaker no spoken yes counts for a change that deletes: this card is his only one
test('a change of hers waits for his yes: a card in or out of a talk; his slide goes back letter for letter, his no with the id; her record of it, or his yes by voice, takes it away', async () => {
  const r = rig(), target = 'recipes: careful, it deletes old-menu.txt \u2013 \u201ctwo lists\u201d', ask = (id: string) => r.say({ type: 'ask', id, action: 'Put this change in', target, kind: 'file', until: Date.now() + 60_000 });
  const sent = () => r.socks.at(-1)!.sent.filter((j) => j.type === 'yes' || j.type === 'no');
  await wait(); r.up();
  ask('j1'); assert.deepEqual([r.her.now().ask?.stands, r.her.now().open], ['asks', false]);
  r.her.answers(false); assert.deepEqual([r.her.now().ask, sent()], [null, [{ type: 'no', id: 'j1' }]]);
  r.her.touch(); await wait(); r.say({ type: 'state', state: 'listening' });
  ask('j2'); r.her.answers(true);
  assert.deepEqual([r.her.now().ask?.stands, sent().at(-1), r.her.now().open, r.her.now().state], ['sent', { type: 'yes', id: 'j2', action: 'Put this change in', target, how: 'slide' }, true, 'listening'], 'and the talk goes on under it');
  r.say({ type: 'record', id: 'j2', held: true }); assert.equal(r.her.now().ask?.stands, 'held');
  ask('j3'); r.say({ type: 'record', id: 'j3', held: true }); assert.equal(r.her.now().ask?.stands, 'held', 'she put it in by his voice');
  ask('j4'); r.drop(); r.her.answers(true); assert.equal(r.her.now().ask?.stands, 'away', 'no line: nothing says that it went out');
  assert.equal(await r.her.keepDoor({ ...DOOR, address: 'https://other.example' }), 'kept'); assert.equal(r.her.now().ask, null, 'another home knows nothing of it');
});

test('while she speaks the screens are told of what has changed, and of nothing else: twenty pieces of her sound draw nothing anew', async () => {
  const r = rig(); await wait(); r.up();
  r.her.touch(); await wait();
  for (const j of [{ type: 'state', state: 'listening' }, { type: 'heard', text: 'which tent' }, { type: 'state', state: 'thinking' }, { type: 'sentence', id: 1, text: 'The lighter one.', filler: false }, { type: 'state', state: 'speaking' }]) r.say(j);
  const piece = (seq: number) => { r.say({ type: 'audio', id: 1, seq, sampleRate: 24_000 }); r.socks.at(-1)?.onmessage?.({ data: new ArrayBuffer(480) }); };
  piece(1); const before = r.seen.length, shown = r.her.now();
  for (let i = 2; i <= 21; i++) piece(i);
  assert.equal(r.seen.length, before); assert.equal(r.her.now(), shown, 'and it is the very same picture');
  r.say({ type: 'sentence', id: 2, text: 'It is dry.', filler: false });
  assert.equal(r.seen.length, before + 2, 'her words, and the thread'); assert.deepEqual(r.seen.at(-1)!.her, ['The lighter one.', 'It is dry.']);
});

test('his written line stands on the glass before she has it: what waits to be told is told only once she has heard him, and not by a line that came back', async () => {
  const r = rig({ kept: { owes: true } }), at = () => { const n = r.her.now(); return [n.his, n.draft, n.news]; };
  await wait(); r.up();
  r.say({ type: 'history', lines: [asks.his, asks.her, asks.alone], more: false });
  r.her.draft('tell me'); assert.equal(r.her.write('tell me'), true);
  assert.deepEqual(at(), ['tell me', '', true]);
  r.her.end();
  assert.deepEqual(at(), ['', 'tell me', true]);
  r.say({ type: 'done' });
  r.her.write('tell me'); r.say({ type: 'state', state: 'listening' });
  assert.deepEqual(at(), ['tell me', '', true]);
  r.say({ type: 'heard', text: 'tell me' });
  assert.deepEqual([...at(), r.kept.owes], ['tell me', '', false, false]);
});

test('her name is the first word under the icon: a build that stands beside his daily app calls her as that one does', () => {
  assert.deepEqual(['Mina', 'Mina Next', ' Mina\u00a0Next ', '', null, undefined].map(herName), ['Mina', 'Mina', 'Mina', 'Her', 'Her', 'Her']);
});

// before: her note stood first, also before an answer of hers and before her waiting question. Most talks end with a note (N12, after his quiet seconds), and it stands until his next touch: so long it hid them
test('what Home says, in the order that counts: an answer that came or waits to be told, or what she holds for him, with her note under it; her note; away, before an answer too; nothing, or the last thing she said', () => {
  const n = rig({ door: null }).her.now(), at = (x: Partial<Now>) => homeSays({ ...n, door: 'kept', home: 'open', can: ['holds'], ...x });
  const all: Partial<Now> = { note: 'a note', away: true, late: 'an answer', news: true, holds: { says: { text: 'One thing is ready.', answers: [{ id: 'show', words: 'Show me' }] }, things: [] } };
  assert.deepEqual(at({ ...all, away: false }), { text: 'an answer', free: true, more: 'a note' });
  assert.deepEqual(at({ ...all, away: false, late: '' }), { text: HOME.news, more: 'a note' });
  assert.deepEqual(at({ late: 'an answer', note: NOTES.N9 }), { text: 'an answer', free: true, more: NOTES.N9, phone: true }, 'its handle still leads to the Settings');
  assert.deepEqual(at({ note: 'a note', holds: all.holds }), { ...all.holds?.says, opens: undefined, more: 'a note' }, 'her question stays, with its answers');
  assert.deepEqual(at(all), { text: 'a note', quiet: true });
  assert.deepEqual(at({ ...all, note: '' }), { text: HOME.away });
  assert.deepEqual(at({ note: '', away: true, keeps: true }), { text: `${HOME.away} ${HOME.awayKeeps}` });
  assert.deepEqual(at({ ...all, note: '', away: false }), { text: 'an answer', free: true }, 'free: a bracket in her own words is a bracket and no handle');
  assert.deepEqual(at({ ...all, note: '', away: false, late: '' }), { text: HOME.news });
  assert.deepEqual(at({ holds: all.holds }), all.holds?.says);
  assert.deepEqual(at({}), { text: HOME.nothing });
  const lines = [{ id: '1', who: 'his' as const, text: 'which tent', at: 1, origin: 'history' as const }, { id: '1a', who: 'her' as const, text: 'The lighter one.', at: 2, origin: 'history' as const }];
  assert.deepEqual(at({ can: ['history'], earlier: { lines, more: false, loading: false } }), { text: 'The lighter one.', quiet: true, free: true }, 'she cannot say yet that nothing waits, so she does not');
  assert.equal(at({ can: ['history'] }), null);
  assert.equal(at({ home: 'closed' }), null, 'nothing is claimed before she has answered');
});

test('an act of his goes to her side once, with its own number', async () => {
  const r = rig();
  r.her.act({ on: 'tent', does: 'yes' }); r.her.act({ on: 'tent', does: 'yes' });
  assert.deepEqual(r.acts, [{ on: 'tent', does: 'yes', n: 1 }, { on: 'tent', does: 'yes', n: 2 }]);
  const thing = { id: 'tent', stands: 'ready' } as Thing;
  r.holds({ says: null, things: [thing] });
  assert.deepEqual(r.her.now().holds.things, [thing]);
});

test('the way back in her words: sent, nothing to go back to, refused, home away', () => {
  assert.deepEqual([{ status: 'idle', detail: '' }, { status: 'sending', detail: '' }, { status: 'ok', detail: 'x' }, { status: 'error', detail: 'Her server refused: no previous version, or she is going back already.' }, { status: 'error', detail: 'made-up' }].map((w) => wayBackOf(w as Parameters<typeof wayBackOf>[0])), ['', 'sending', 'sent', 'none', 'away']);
});

test('handles: [square brackets] are never drawn or read aloud, a handle keeps its number over its words, and what stands behind it is not part of it', () => {
  const text = 'Give me [a link], [a program at home], or say what I should keep.';
  assert.equal(plain(text), 'Give me a link, a program at home, or say what I should keep.');
  assert.deepEqual(handlesOf(text), ['a link', 'a program at home']);
  assert.deepEqual(atoms(text).slice(2, 5), [[{ t: 'a', h: 0 }], [{ t: 'link', h: 0 }, { t: ',', h: null }], [{ t: 'a', h: 1 }]]);
  for (const [k, lines] of Object.entries(FIRST_LINES)) for (const l of lines) if (l) assert.equal(l.split('[').length, l.split(']').length, k);
});

test('her own words are no sentence of the app: a bracket in them stays a bracket, and a break, a tab or a hard space makes no word of its own', () => {
  const words = (text: string, free?: boolean) => atoms(text, free).map((w) => w.map((p) => (p.h === null ? p.t : `<${p.t}>`)).join(''));
  assert.deepEqual(words('Take array[0], see [the notes].', true), ['Take', 'array[0],', 'see', '[the', 'notes].']);
  assert.deepEqual(words('Take [array 0], see [the notes].'), ['Take', '<array>', '<0>,', 'see', '<the>', '<notes>.'], 'in a sentence of the app they are handles');
  for (const free of [true, false]) assert.deepEqual(words('  Milk\n\n Bread\tand  ten\u00a0eggs ', free), ['Milk', 'Bread', 'and', 'ten\u00a0eggs']);
});

test('Teach says nothing that is not so: each line of what she can do hangs on an ability she names or a tool in the list of her tools', () => {
  const NAMED = ['talk', 'history'], TOOLS = ['look_up', 'calculate', 'what_waits', 'write_down', 'think_deeper'];
  for (const l of TEACH.can[1]) assert.ok([...NAMED, ...TOOLS].includes(l.by), l.says);
  assert.deepEqual(TEACH.can[1].flatMap((l) => (TOOLS.includes(l.by) ? [l.by] : [])).sort(), [...TOOLS].sort());
  assert.deepEqual(TEACH.ends[1].map((l) => l.until), ['see', 'make', 'push', 'ring', 'think']);
});

// a screen names a word, a hand and a measure; it types none
const files = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : /\.tsx$/.test(e.name) ? [path.join(dir, e.name)] : []));
const bare = (f: string) => fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"])\/\/.*$/gm, '$1');
test('no sentence is typed into a screen: every word comes from look/words.ts or from her', () => {
  for (const f of files('src/glass')) {
    const look = (n: ts.Node): void => {
      const s = ts.isJsxText(n) || ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n) ? n.text : '';
      if (!ts.isImportDeclaration(n.parent ?? n) && /[A-Za-z’]{2,}[,.]? [A-Za-z’]{2,}/.test(s)) assert.ok(/gradient|rgba?\(|circle|^(left|right) (top|bottom)$|outside of the glass/.test(s), `${f}: "${s.trim()}"`);
      ts.forEachChild(n, look);
    };
    look(ts.createSourceFile(f, fs.readFileSync(f, 'utf8'), ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX));
  }
});
test('no size and no family of letters is typed into a screen: it names a hand of look/letters.ts', () => {
  for (const f of files('src/glass')) if (!/look\.tsx$|bar[\\/]Bar\.tsx$/.test(f)) assert.ok(!/font(Size|Family|Weight)\s*:/.test(bare(f)), f);
});
test('nor is a share of a colour: words in one that nobody has measured are words he cannot read. The five that are typed are no words at rest', () => {
  const typed = files('src/glass').filter((f) => !/[\\/]light[\\/]/.test(f)).flatMap((f) => [...bare(f).matchAll(/\bopacity(?:=\{|: )[^,;}]*?(?<![\w.])0?\.\d/g)].map(() => path.basename(f)));
  assert.deepEqual(typed.sort(), ['Bar.tsx', 'Holds.tsx', 'Words.tsx', 'WritingLine.tsx', 'signs.tsx'], 'the signs of a talk as the pill draws together, a line he throws away, a handle under his finger, his level, the thin lines of a sign');
});
