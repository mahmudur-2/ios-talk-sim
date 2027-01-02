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
import { ABOUT, CLOSED, FIRST_LINES, GIVES, HOME, NOTES, SEE, TEACH } from '../look/words.ts';
import type { Give, Went } from '../jobs/give.ts';
import { makePhoneOutside } from '../outside/phone.ts';
import type { Outside } from '../outside/port.ts';
import type { Given } from '../phone/port.ts';
import type { CardPicture } from '../outside/card.ts';
import type { NativeLater } from '../push/later.ts';
import type { BrainFetch } from '../shell/brain.ts';
import type { FileFetch } from '../shell/held.ts';
import type { Door } from '../shell/shell.ts';
import type { Sound } from '../sound/port.ts';
import { makeBrainStub } from '../talk/brain-stub.ts';
import { THINGS } from '../talk/held-stub.ts';
import type { LineSocket } from '../talk/talk-line.ts';
import { atoms, handlesOf, plain } from './handles.ts';
import { herName, makeHer, shutIn, silent, wayBackOf } from './her.ts';
import type { Her, Keeps, Now } from './her.ts';
import { homeSays } from './home/says.ts';

const DOOR: Door = { address: 'https://door.example', clientId: 'made-up-id.access', clientSecret: 'made-up-secret' }, wait = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const all: Her[] = [];
test.afterEach(() => { all.splice(0).forEach((h) => h.close()); });              // no line of a made-up door goes on trying
function rig(o: { door?: Door | null | 'locked'; kept?: Record<string, unknown>; awayMs?: number; held?: Held; saves?: () => Promise<void>; mute?: boolean; opens?: readonly string[]; front?: boolean; takesAnyway?: boolean; outside?: Outside; give?: Give; fetch?: BrainFetch; files?: FileFetch; ringer?: NativeLater; card?: Parameters<typeof makeHer>[0]['card'] } = {}) {       // files: the road to her files, and then no side is given: the real one is made
  const socks: (LineSocket & { sent: { type: string; text?: string }[] })[] = [], kept: Record<string, unknown> = { ...o.kept }, saved: Door[] = [], acts: unknown[] = [];
  const one = <T,>(k: string, none: T) => ({ read: () => (kept[k] as T) ?? none, write: (v: T) => { kept[k] = v; } });
  const keeps: Keeps = { door: { read: async () => { if (o.door === 'locked') throw new Error('locked'); return o.door === undefined ? DOOR : o.door; }, save: async (d) => { await o.saves?.(); saved.push(d); } }, words: one('words', ''), owes: one('owes', false), opened: one('opened', false), since: one('since', 0), told: one('told', '') };
  const sound: Sound = { open: async () => ({ ok: true, out: 'speaker' }), close() {}, mic() {}, play() {}, halt() {}, listen: () => () => {} };
  let held = o.held ?? { says: null, things: [] }; const eyes = new Set<(h: Held) => void>();
  const her = makeHer({
    name: 'Her', keeps, sound, outside: o.outside ?? { take: () => false, listen: () => () => {} }, awayMs: o.awayMs ?? 60_000, mute: o.mute ?? true, opens: o.opens, front: o.front, takesAnyway: o.takesAnyway, give: o.give, ringer: o.ringer, card: o.card, fetch: o.fetch ?? (async () => { throw new Error('no road'); }),
    connect: () => { const s = { binaryType: '', onopen: null, onmessage: null, onerror: null, onclose: null, sent: [], send(d: unknown) { if (typeof d === 'string') s.sent.push(JSON.parse(d)); }, close() { s.onclose?.({}); } } as unknown as (typeof socks)[number]; socks.push(s); return s; },
    ...(o.files ? { files: o.files } : { side: { now: () => held, watch: (f) => { eyes.add(f); return () => { eyes.delete(f); }; }, act: (a) => acts.push(a) } }),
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
const presses = () => { let mark = false, on = () => {}; return { press: () => { mark = true; on(); }, outside: makePhoneOutside({ take: () => { const was = mark; mark = false; return was; }, addListener: (name, f) => { if (name === 'press') on = f as () => void; return { remove() {} }; } }) }; };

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
  assert.deepEqual([shutIn(r.her.now()), shutIn({ door: 'none', can: [] })], [[], ['think', 'see', 'make']], 'but none looks shut in the bar before she has said what she can, as long as there is a way to her');
  r.up(['talk', 'toss']);
  assert.deepEqual([r.her.now().home, closedTo(r.her.now().can), shutIn(r.her.now())], ['open', ['think', 'make'], ['think', 'make']]);
  assert.deepEqual(Object.keys(CLOSED).sort(), ['make', 'see', 'think']);
});

test('whatever her side names, this build opens only what stands on its own list: with everything named, See opens, and Make and Think with what she holds, and nothing half-built shows', async () => {
  const every = ['talk', 'history', 'brain', 'holds', 'think', 'see', 'make', 'minds', 'note', 'push', 'ring', 'toss', 'late', 'explain', 'something of a later day'];
  const r = rig({ opens: OPENS });
  await wait(); r.up(every);
  assert.deepEqual([...r.her.now().can].sort(), ['brain', 'history', 'holds', 'push', 'talk', 'toss']);
  assert.deepEqual(closedTo(r.her.now().can), []);
  assert.equal(homeSays(r.her.now())?.text, HOME.nothing, 'what waits in it stands on Home first, and nothing does');
  for (const [named, closed] of [[['holds'], ['see']], [['reminders'], ['see', 'make']], [['talk', 'history', 'toss'], ['think', 'make']]] as const) assert.deepEqual(closedTo(named), closed, `${named}: what fills a place opens it`);
  r.say({ type: 'hello', abilities: ['history'] });
  assert.deepEqual(r.her.now().can, ['history'], 'the list opens nothing that she does not name');
  assert.deepEqual([...OPENS], ['talk', 'history', 'toss', 'push', 'reminders', 'brain', 'holds', 'named'], 'named: the phone may hear her name by itself; toss: the place See, and the plus in his writing line; brain: who thinks for her, under her name; push and reminders: his locked phone rings, and what is ahead stands in Think; holds: what her hands made');
  const app = fs.readFileSync('App.tsx', 'utf8');
  assert.match(app, /makeHer\(\{[\s\S]*\bopens: OPENS\b[\s\S]*\}\);/, 'and the app gives its list');
  assert.match(app, /\bopens: OPENS\.filter\(\(a\) => \(a !== 'push' \|\| mayRing\(PhonePush\)\) && \(a !== 'reminders' \|\| !!PhonePush\?\.later\) && \(a !== 'toss' \|\| !!PhoneMedia\?\.pick\)\)/, 'without her ring, where iOS does not let this build ring; without the phone’s own, in a build that has none; and See stays closed where there is nothing to pick with');
});

test('nothing says too early that she cannot do it yet: with a way home she has a breath from the start, once, to name what this build can open; without one nothing is waited for', async () => {
  const none = rig({ door: null }), locked = rig({ door: 'locked' }), sleeps = rig({ kept: { opened: true } }), quick = rig(), built = rig({ opens: OPENS }), all = 'talk think toss make', own = 'talk history toss push reminders brain holds named', unsure = () => [none, locked, sleeps, quick, built].map((r) => r.her.now().unsure.join(' '));
  assert.deepEqual(unsure(), [all, all, all, all, own], 'her door is being read; a name of a place that this build has nothing for is not waited for');
  await wait();
  assert.deepEqual(unsure(), ['', '', all, all, own]);
  quick.up(['talk', 'toss']); built.up(['talk', 'toss']);
  assert.deepEqual([quick, built].map((r) => r.her.now().unsure), [[], []]);
  for (const r of [quick, built]) assert.ok(!r.seen.some((n) => !n.unsure.includes('toss') && closedTo(n.can).includes('see')), 'a home that answers quickly: See never says that it is closed');
  assert.ok(!built.seen.some((n) => !n.unsure.includes('talk') && !n.can.includes('talk')), 'nor does Teach say that she can do nothing');
  assert.deepEqual([none, locked, quick, built].map((r) => silent(r.her.now())), [null, null, null, null], 'without a way home the places say what they always say, and where home has answered they know');
  await wait(page.unsureMs + 20);
  assert.deepEqual(sleeps.seen.at(-1)!.unsure, [], 'the breath is over, and the screens hear of it');
  assert.equal(silent(sleeps.her.now()), HOME.slow, 'home has not answered yet: nobody says that she can’t');
  sleeps.her.front(false); sleeps.her.front(true); sleeps.drop();
  assert.deepEqual(sleeps.her.now().unsure, [], 'and it does not begin again when he comes back');
});

test('home does not answer: after a while she says so and rests; the first answer ends it. A door that never opened yet may be a wrong address, and that note stays', async () => {
  const r = rig({ awayMs: 20, kept: { opened: true } });
  await wait(40);
  assert.deepEqual([r.her.now().away, homeSays(r.her.now())?.text, silent(r.her.now())], [true, HOME.away, HOME.away], 'and so do the places');
  r.up();
  assert.deepEqual([r.her.now().away, r.her.now().home, silent(r.her.now())], [false, 'open', null]);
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
  r.her.answers(false, r.her.now().ask!); assert.deepEqual([r.her.now().ask, sent()], [null, [{ type: 'no', id: 'j1' }]]);
  r.her.touch(); await wait(); r.say({ type: 'state', state: 'listening' });
  ask('j2'); r.her.answers(true, r.her.now().ask!);
  assert.deepEqual([r.her.now().ask?.stands, sent().at(-1), r.her.now().open, r.her.now().state], ['sent', { type: 'yes', id: 'j2', action: 'Put this change in', target, how: 'slide' }, true, 'listening'], 'and the talk goes on under it');
  r.say({ type: 'record', id: 'j2', held: true }); assert.equal(r.her.now().ask?.stands, 'held');
  ask('j3'); r.say({ type: 'record', id: 'j3', held: true }); assert.equal(r.her.now().ask?.stands, 'held', 'she put it in by his voice');
  // before: his yes went to the newest card, also when it had come while he slid the one before it, and the glass had not drawn it yet
  ask('j4'); const reads = r.her.now().ask!, was = sent().length; ask('j5'); r.her.answers(true, reads); r.her.answers(false, reads);
  assert.deepEqual([sent().length, r.her.now().ask?.id, r.her.now().ask?.stands], [was, 'j5', 'asks'], 'neither his yes nor his no to the card that he reads goes to another one');
  r.say({ type: 'ask', id: 'j5', action: 'Put this change in', target: 'recipes: other words', kind: 'file', until: Date.now() + 60_000 }); r.her.answers(true, { ...reads, id: 'j5' }); assert.equal(sent().length, was, 'nor to other words under the same id');
  r.drop(); r.her.answers(true, r.her.now().ask!); assert.equal(r.her.now().ask?.stands, 'away', 'no line: nothing says that it went out');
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

// what he gives her: it reaches her, or does not, when the test says so
const road = () => { const on: { id: string; words: string; own?: true; stop: AbortSignal; went: (w: Went) => void }[] = [], give: Give = (_, it, words, stop) => new Promise((went) => { on.push({ id: it.id, words, own: it.private, stop, went }); }); return { on, give }; };
const out = (r: ReturnType<typeof rig>) => r.socks[0].sent.filter((j) => j.type !== 'history');   // what went to her by the line; that it asks for the thread as soon as it is open is no word of his
const picture = (id: string): Given => ({ id, name: 'Photo', looks: 'small', load: { kind: 'picture', body: 'bWFkZSB1cA==', mime: 'image/jpeg', name: `${id}.jpg` } }), ids = (g: readonly Given[]) => g.map((x) => x.id);
const WHYS = [['away', GIVES.not.away], ['later', GIVES.not.later], ['full', GIVES.not.full], ['big', GIVES.not.big], ['unread', GIVES.not.unread], ['key', NOTES.N18]] as const;

test('what he gives her goes up before his line, one thing after the other, and his line follows when she has all of it; until then the glass shows that it is on its way, and nothing says more', async () => {
  const { on, give } = road(), r = rig({ give }), at = () => { const n = r.her.now(); return [ids(n.given), n.giving, n.draft, n.his, n.note]; }, lines = () => out(r).map((j) => j.type);
  await wait(); r.up(['talk', 'toss']);
  r.her.draft('Which one is dry?'); r.her.give(picture('a')); r.her.give({ ...picture('b'), private: true });
  assert.deepEqual([at(), on.length], [[['a', 'b'], false, 'Which one is dry?', '', ''], 0], 'picked is not given');
  assert.equal(r.her.write(r.her.now().draft), true);
  assert.deepEqual([at(), on.length, lines()], [[['a', 'b'], true, 'Which one is dry?', '', ''], 1, []]);
  assert.equal(r.her.write(r.her.now().draft), false, 'it is on its way: a second touch sends nothing twice');
  on[0].went('kept'); await wait();
  assert.deepEqual([at(), lines()], [[['b'], true, 'Which one is dry?', '', ''], []]);
  assert.deepEqual(on.map((x) => [x.id, x.words, x.own]), [['a', 'Which one is dry?', undefined], ['b', 'Which one is dry?', true]], 'his words go beside each: she reads there whether he calls it private');
  r.her.draft('Which one is dry? And');
  on[1].went('kept'); await wait();
  assert.deepEqual([at(), ids(r.her.now().gave), lines()], [[[], false, 'And', 'Which one is dry?', ''], ['a', 'b'], ['start']], 'what he has typed meanwhile is his next line');
  assert.ok(r.her.now().gave.every((g) => g.looks && !g.load), 'the picture itself does not stay in the memory');
  r.say({ type: 'state', state: 'listening' });
  assert.deepEqual(r.socks[0].sent.at(-1), { type: 'heard', text: 'Which one is dry?', final: true, ear: 'keyboard' });
  r.say({ type: 'heard', text: 'Which one is dry?' }); r.say({ type: 'sentence', id: 1, text: 'The left one.', filler: false }); r.say({ type: 'done' }); r.say({ type: 'state', state: 'idle' });
  assert.deepEqual(ids(r.her.now().gave), ['a', 'b'], 'they stand under his line as long as it stands');
  assert.equal(r.her.write('And'), true);
  assert.deepEqual([r.her.now().his, r.her.now().gave], ['And', []]);
});

test('what does not reach her stays in his line with his words, and one sentence says why; his next touch gives her only what she does not have', async () => {
  for (const [went, says] of WHYS) {
    const { on, give } = road(), r = rig({ give }), at = () => { const n = r.her.now(); return [ids(n.given), n.giving, n.draft, n.his, n.note]; };
    await wait(); r.up(['talk', 'toss']);
    r.her.draft('Look'); r.her.give(picture('a')); r.her.give(picture('b')); r.her.write('Look');
    on[0].went('kept'); await wait(); on[1].went(went); await wait();
    assert.deepEqual([at(), homeSays(r.her.now())?.text, out(r)], [[['b'], false, 'Look', '', says], says, []], went);
    assert.equal(r.her.write('Look'), true);
    assert.deepEqual([at(), on.map((x) => x.id)], [[['b'], true, 'Look', '', ''], ['a', 'b', 'b']], 'the same thing under the same id');
    on[2].went('kept'); await wait();
    assert.deepEqual([at(), ids(r.her.now().gave)], [[[], false, '', 'Look', ''], ['a', 'b']]);
  }
});

test('a thing alone needs no word of his: "I have it." stands when she has it and not before, until he says something else', async () => {
  const { on, give } = road(), r = rig({ give });
  await wait(); r.up(['talk', 'toss']);
  r.her.give(picture('a')); r.her.write('');
  assert.deepEqual([r.her.now().giving, r.her.now().note], [true, '']);
  on[0].went('kept'); await wait();
  assert.deepEqual([r.her.now().given, r.her.now().giving, homeSays(r.her.now())?.text, out(r)], [[], false, GIVES.has, []]);
  r.her.touch(); await wait();
  assert.equal(r.her.now().note, '');
  // in an open talk her next answer has it: her word stands while she begins to listen anew, and his next one ends it
  r.say({ type: 'state', state: 'listening' }); r.say({ type: 'heard', text: 'look' }); r.say({ type: 'sentence', id: 1, text: 'Show me.', filler: false }); r.say({ type: 'done' }); r.say({ type: 'state', state: 'idle' });
  r.her.give(picture('b')); r.her.write(''); on[1].went('kept'); await wait();
  assert.deepEqual([r.her.now().open, r.her.now().note], [true, GIVES.has]);
  r.say({ type: 'state', state: 'listening' });
  assert.equal(r.her.now().note, GIVES.has);
  r.say({ type: 'heard', text: 'what is it' });
  assert.deepEqual([r.her.now().his, r.her.now().note], ['what is it', '']);
  // with words of his in the same talk: they are his turn, and the thing stands under them
  r.say({ type: 'sentence', id: 1, text: 'A bowl.', filler: false }); r.say({ type: 'done' }); r.say({ type: 'state', state: 'idle' }); r.say({ type: 'state', state: 'listening' });
  r.her.give(picture('c')); r.her.write('and this one'); on[2].went('kept'); await wait();
  assert.deepEqual([r.her.now().his, ids(r.her.now().gave), r.her.now().open, r.socks[0].sent.at(-1)], ['and this one', ['c'], true, { type: 'heard', text: 'and this one', final: true, ear: 'keyboard' }]);
});

test('he takes it out again while it is on its way, or gives her another door: nothing of it goes on, and his words are still there', async () => {
  const { on, give } = road(), r = rig({ give });
  await wait(); r.up(['talk', 'toss']);
  r.her.draft('Look'); r.her.give(picture('a')); r.her.give(picture('b')); r.her.write('Look');
  r.her.takeOut('a');
  assert.deepEqual([on[0].stop.aborted, ids(r.her.now().given), r.her.now().giving, r.her.now().draft, r.her.now().note], [true, ['b'], false, 'Look', '']);
  on[0].went('kept'); await wait();
  assert.deepEqual([on.length, out(r), r.her.now().draft], [1, [], 'Look'], 'a word of hers that comes too late starts nothing');
  r.her.write('Look');
  assert.equal(await r.her.keepDoor({ ...DOOR, address: 'https://other.example' }), 'kept');
  assert.deepEqual([on[1].stop.aborted, ids(r.her.now().given), r.her.now().giving, r.her.now().draft], [true, ['b'], false, 'Look']);
});

test('what his phone could not give says why: too big, not to be opened, or the camera is off, and that one leads to the iPhone’s Settings', async () => {
  const r = rig();
  await wait(); r.up(['talk', 'toss']);
  for (const not of ['big', 'unread', 'camera'] as const) { r.her.give({ not }); assert.deepEqual([r.her.now().given, homeSays(r.her.now())], [[], { text: GIVES.not[not], quiet: true, ...(not === 'camera' ? { phone: true } : {}) }]); }
  assert.equal(handlesOf(GIVES.not.camera).length, 1);
  r.her.give(picture('a'));
  assert.equal(r.her.now().note, '', 'the next thing ends it');
});

// before: See was a closed page. What he had to show her went with the plus of his writing line, and nobody listened when it was there
const sees = (r: ReturnType<typeof rig>) => { const n = r.her.now(); return [n.sees?.it.id, n.sees?.stands, n.note, n.open]; };
test('what he shows her in See goes up at once and alone; her word that she has it stands while she begins to listen, and his question ends it; the next one goes up in the same talk', async () => {
  const { on, give } = road(), r = rig({ give });
  await wait(); r.up(['talk', 'toss']);
  r.her.draft('Buy clay'); r.her.give({ ...picture('x'), private: true });
  r.her.see(picture('a'));
  assert.deepEqual([sees(r), on.map((x) => [x.id, x.words, x.own])], [['a', 'goes', '', false], [['a', '', undefined]]]);
  on[0].went('kept'); await wait();
  assert.deepEqual([sees(r), homeSays(r.her.now())?.text], [['a', 'has', SEE.has, false], SEE.has], 'on Home too, if he has gone there meanwhile');
  assert.ok(r.her.now().sees?.it.load, 'the picture is whole for as long as it stands there');
  r.her.touch('see'); await wait();
  r.say({ type: 'state', state: 'listening' });
  assert.deepEqual(sees(r), ['a', 'has', SEE.has, true]);
  r.say({ type: 'heard', text: 'what is it' });
  assert.deepEqual([sees(r), r.her.now().his], [['a', 'has', '', true], 'what is it']);
  assert.deepEqual([r.her.now().draft, ids(r.her.now().given), r.her.now().giving, r.her.now().gave], ['Buy clay', ['x'], false, []], 'what waits in his writing line has stayed there');
  r.say({ type: 'sentence', id: 1, text: 'A bowl.', filler: false }); r.say({ type: 'done' }); r.say({ type: 'state', state: 'idle' }); r.say({ type: 'state', state: 'listening' });
  r.her.see(null); r.her.see(picture('b'));
  assert.deepEqual(sees(r), ['b', 'goes', '', true]);
  on[1].went('kept'); await wait();
  assert.deepEqual(sees(r), ['b', 'has', SEE.has, true]);
  r.her.writes(true);
  assert.deepEqual(sees(r), ['b', 'has', '', true], 'he takes the pen and asks in letters');
  r.her.writes(false); r.her.see(picture('c')); on[2].went('kept'); await wait(); r.her.end();
  assert.deepEqual(sees(r), ['c', 'has', '', false], 'End takes her word along');
});

test('what did not get there in See says why and goes again as the same thing; while one is on its way the next one takes its place; another home has seen nothing of it', async () => {
  for (const [went, says] of WHYS) {
    const { on, give } = road(), r = rig({ give });
    await wait(); r.up(['talk', 'toss']);
    r.her.see(picture('a')); on[0].went(went); await wait();
    assert.deepEqual(sees(r), ['a', 'not', says, false], went);
    r.her.see(r.her.now().sees!.it);
    assert.deepEqual([sees(r), on.map((x) => x.id)], [['a', 'goes', '', false], ['a', 'a']]);
    on[1].went('kept'); await wait();
    assert.deepEqual(sees(r), ['a', 'has', SEE.has, false]);
  }
  const { on, give } = road(), r = rig({ give });
  await wait(); r.up(['talk', 'toss']);
  r.her.see(picture('a')); r.her.see(picture('b'));
  on[0].went('away'); await wait();
  assert.deepEqual([on[0].stop.aborted, sees(r)], [true, ['b', 'goes', '', false]], 'nothing more is said of the first');
  await r.her.keepDoor({ ...DOOR, address: 'https://other.example' });
  assert.deepEqual([on[1].stop.aborted, sees(r)], [true, ['b', 'not', '', false]], 'it waits there for his touch');
  r.her.see(r.her.now().sees!.it); on[2].went('kept'); await wait();
  await r.her.keepDoor(DOOR);
  assert.deepEqual(sees(r), [undefined, undefined, '', false]);
});

test('in See her other words come first: a camera that is off, that she heard nothing, and "One moment." to a written line while the picture is on its way; of a file only its name stays', async () => {
  const { on, give } = road(), r = rig({ give });
  await wait(); r.up(['talk', 'toss']);
  r.her.see({ not: 'camera' });
  assert.deepEqual(sees(r), [undefined, undefined, GIVES.not.camera, false]);
  r.her.see(null);
  assert.equal(r.her.now().note, '', 'he looks for another one');
  r.her.see({ id: 'f', name: 'list.txt', load: { kind: 'file', body: 'bWFkZSB1cA==', mime: 'text/plain', name: 'list.txt' } });
  r.her.draft('What is in it?');
  assert.deepEqual([r.her.write('What is in it?'), r.her.now().note, r.her.now().draft, out(r)], [false, HOME.slow, 'What is in it?', []], 'his line would be there before it');
  on[0].went('kept'); await wait();
  assert.deepEqual([sees(r), r.her.now().sees?.it], [['f', 'has', SEE.has, false], { id: 'f', name: 'list.txt' }]);
  r.her.touch('see'); await wait();
  r.say({ type: 'state', state: 'listening' }); r.say({ type: 'error', code: 'empty' }); r.say({ type: 'state', state: 'idle' });
  assert.deepEqual(sees(r), ['f', 'has', NOTES.N1, false]);
  assert.equal(r.her.write('What is in it?'), true);
  assert.deepEqual([r.her.now().his, r.her.now().note, on.length], ['What is in it?', '', 1], 'she has it: his line goes out alone');
});

test('an act of his goes to her side once, with its own number', async () => {
  const r = rig();
  r.her.act({ on: 'tent', does: 'yes' }); r.her.act({ on: 'tent', does: 'yes' });
  assert.deepEqual(r.acts, [{ on: 'tent', does: 'yes', n: 1 }, { on: 'tent', does: 'yes', n: 2 }]);
  const thing = { id: 'tent', stands: 'ready' } as Thing;
  r.holds({ says: null, things: [thing] });
  assert.deepEqual(r.her.now().holds.things, [thing]);
});

test('where no side is given what she holds comes over her line: Home says it, his touch goes out on it, and a file comes from her door; what he put off is not said, and not that nothing waits either; another door holds nothing of it', async () => {
  const asked: string[] = [], r = rig({ opens: OPENS, files: async (url) => { asked.push(url); return { ok: true, url, text: async () => '<p>made up</p>', arrayBuffer: async () => new ArrayBuffer(0) }; } }), ids = () => r.her.now().holds.things.map((x) => x.id), says = () => homeSays(r.her.now());
  await wait(); r.up(['talk', 'holds']);
  assert.deepEqual([ids(), says()?.text], [[], HOME.nothing]);
  r.say({ type: 'holds', things: THINGS });
  assert.deepEqual([ids(), says()?.text, says()?.answers?.map((a) => a.id)], [THINGS.map((x) => x.id), THINGS[1].line, ['show', 'later']]);
  r.her.act({ on: 'home', does: 'later' }); r.her.act({ on: 'home', does: 'later' });
  assert.equal(says(), null, 'the change waits on, and he knows it');
  r.her.act({ on: 'H6', does: 'yes' });
  assert.equal(r.her.now().holds.things[1].touch, 'sent', 'seen at once');
  const { n, ...act } = r.socks.at(-1)!.sent.at(-1) as unknown as { n: number };
  assert.deepEqual([act, n > 1e12], [{ type: 'act', on: 'H6', does: 'yes' }, true]);
  assert.deepEqual([await r.her.file?.('H4/page.html'), asked], ['<p>made up</p>', [`${DOOR.address}/companion/thing/H4/page.html`]]);
  assert.match(String(r.kept.told), /H6/);
  assert.equal(await r.her.keepDoor({ ...DOOR, address: 'https://another.example' }), 'kept');
  assert.deepEqual(ids(), []);
});

test('her reminders come over her line to the notices of this phone, and she hears which ones ring; in a talk the next minute is hers, and where her line is gone it is the phone\'s', async () => {
  const set = new Map<string, number>(), r = rig({ ringer: { later: async (id, _t, _b, at) => { set.set(id, at); return true; }, never: (ids) => { ids.forEach((id) => set.delete(id)); }, own: async () => ({ device: 'd1', may: true, waiting: [...set.keys()], shown: [] }) } });
  const said = () => r.socks.flatMap((s) => s.sent as { type: string; rings?: string[] }[]).filter((j) => j.type === 'reminders').map((j) => j.rings), at = Date.now() + 30_000, list = { type: 'reminders', all: [{ id: 'r1', at, title: 'Her', body: 'The fern.' }] };
  await wait(); r.up(['reminders']); r.say(list); await wait(5);
  assert.deepEqual([[...set], said()], [[['r1', at]], [['r1']]]);
  r.her.touch(); await wait(5); assert.deepEqual([r.her.now().open, set.size], [true, 0], 'she says it herself');
  r.say(list); await wait(5); assert.deepEqual([set.size, said().at(-1)], [0, []]);
  r.drop(); await wait(5); assert.deepEqual([...set.keys()], ['r1'], 'her line is gone: nobody else tells him');
  await wait(550); r.up([]); await wait(5); assert.equal(set.size, 0, 'her server does not ring this way any more');
});

test('what she reminds him of stands on the glass as she said it last, also on a phone that rings nothing by itself; not any more once she does not name it, and another door knows nothing of it', async () => {
  const r = rig(), all = [{ id: 'r1', at: Date.now() + 60_000, title: 'Her', body: 'The fern.' }], words = () => r.her.now().reminds.map((x) => x.body);
  await wait(); r.up(['reminders']); assert.deepEqual(words(), []);
  r.say({ type: 'reminders', all }); assert.deepEqual([words(), r.seen.at(-1)!.reminds.length], [['The fern.'], 1], 'and the screens hear of it');
  r.drop(); assert.deepEqual(words(), ['The fern.'], 'her line is gone, his fern is not');
  await wait(550); r.up([]); assert.deepEqual(words(), []);
  r.say({ type: 'reminders', all }); assert.equal(await r.her.keepDoor({ ...DOOR, address: 'https://another.example' }), 'kept'); assert.deepEqual(words(), []);
});

test('which reminder rings as an alarm is the phone\'s word: it stands beside its hour only once the phone has set one', async () => {
  let lets = false;
  const r = rig({ ringer: { later: async () => true, alarm: async () => lets, never: () => {}, own: async () => ({ device: 'd1', may: true, waiting: [], shown: [], alarms: lets ? 'yes' as const : 'no' as const }) } }), loud = () => r.her.now().reminds.map((x) => x.loud ?? false), list = { type: 'reminders', all: [{ id: 'r1', at: Date.now() + 600_000, title: 'Her', body: 'Get up.', loud: true }, { id: 'r2', at: Date.now() + 900_000, title: 'Her', body: 'The fern.' }] };
  await wait(); r.up(['reminders']); r.say(list); await wait(5); assert.deepEqual(loud(), [false, false], 'he lets this app set none');
  lets = true; r.say(list); await wait(5); assert.deepEqual(loud(), [true, false]);
  r.say(list); assert.deepEqual(loud(), [true, false], 'the same list again: no blink'); await wait(5);
  r.drop(); await wait(550); r.up([]); await wait(5); assert.deepEqual(loud(), [], 'her server does not ring this way any more');
});

test('her card on the lock screen lies there for as long as a talk is open, in his look, and hears that she speaks only once he has left the app', async () => {
  const got: (string | CardPicture)[] = [], r = rig({ card: { look: () => 'peach', native: { may: () => true, begin: async (p) => { got.push(`laid ${p.look}`); return true; }, turn: (p) => { got.push(p); }, end: () => { got.push('gone'); } } } });
  await wait(); r.up(); assert.deepEqual(got, []); r.her.touch(); await wait(5); r.say({ type: 'state', state: 'listening' }); r.say({ type: 'state', state: 'speaking' }); assert.deepEqual(got, ['laid peach']);
  await wait(2050); r.her.front(false); const now = got.at(-1) as unknown as CardPicture; assert.ok(now.speaks && now.look === 'peach', JSON.stringify(got));
  r.her.close(); assert.equal(got.at(-1), 'gone');
});

test('who thinks for her is asked and shown only where she names it: then under her name stands a sentence he can change, by home\'s word alone, and no touch on it goes to her day', async () => {
  const home = makeBrainStub(), asked: string[] = [], fetch: BrainFetch = async (url, { method, body }) => { asked.push(`${method} ${new URL(url).pathname}${body ? ` ${body}` : ''}`); const [status, j] = method === 'GET' ? home.get() : home.post(JSON.parse(body!)); return { ok: status === 200, status, json: async () => j }; };
  const r = rig({ fetch, opens: OPENS }), says = () => { const she = r.her.now().holds.minds?.[0]; return [she?.as?.says, she?.as?.waits, she?.caption]; };
  await wait(); r.up(['talk', 'history']); r.her.thinks(true); await wait();
  assert.deepEqual([r.her.now().holds.minds, asked], [undefined, []], 'not named: nobody asks, and her name leads to the page about her as before');
  r.drop(); await wait(550); r.up(['talk', 'brain']);
  assert.deepEqual(r.her.now().holds.minds, [{ id: 'herself', stands: 'in' }], 'named: her name unfolds, and the sentence comes with home\'s answer');
  await wait();
  assert.deepEqual([says(), asked], [['As [Opus], at [low] effort.', false, undefined], ['GET /companion/brain']]);
  r.say({ type: 'history', lines: [], more: false }); await wait();
  assert.equal(asked.length, 1, 'once each time the line opens');
  r.her.touch(); await wait(); r.say({ type: 'state', state: 'listening' });
  r.her.act({ on: 'brain', does: 'choose', with: 'Sonnet' });
  assert.deepEqual([says(), r.her.now().open, r.her.now().state], [['As [Opus], at [low] effort.', true, undefined], true, 'listening'], 'also in a talk that is open, and the talk goes on');
  await wait();
  assert.deepEqual(says(), ['As [Sonnet], at [low] effort.', false, 'For today. [Back to usual]']);
  const held = r.her.now().holds;
  r.her.draft('And the'); assert.equal(r.her.now().holds, held, 'the same thing until home says another: nothing is drawn anew for it');
  r.her.act({ on: 'brain', does: 'choose', with: 'a word of nobody' }); r.her.act({ on: 'brain', does: 'touch', with: 'Back to usual' }); await wait();
  assert.deepEqual(says(), ['As [Opus], at [low] effort.', false, undefined]);
  r.her.thinks(true); await wait();
  assert.deepEqual([asked.slice(1), r.acts], [['POST /companion/brain {"brain":"sonnet"}', 'POST /companion/brain {"usual":true}', 'GET /companion/brain'], []], 'he opens her names: home is asked anew');
  r.her.act({ on: 'brain', does: 'choose', with: 'Qwen' }); await wait();
  assert.deepEqual(says(), ['As [Opus], at [low] effort.', false, 'That one sleeps right now.']);
  r.her.thinks(false); assert.deepEqual(says(), ['As [Opus], at [low] effort.', false, undefined], 'he has read it, and it is not there when he opens her names again');
  r.say({ type: 'hello', abilities: ['talk'] });
  assert.equal(r.her.now().holds.minds, undefined, 'a release of hers that does not name it any more');
  assert.equal(await r.her.keepDoor({ ...DOOR, address: 'https://other.example' }), 'kept'); r.up(['brain']);
  assert.deepEqual(r.her.now().holds.minds, [{ id: 'herself', stands: 'in' }], 'another home has not said it yet');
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
  const NAMED = ['talk', 'history', 'toss', 'holds', 'reminders'], TOOLS = ['look_up', 'calculate', 'what_waits', 'write_down', 'think_deeper'];
  for (const l of TEACH.can[1]) assert.ok([...NAMED, ...TOOLS].includes(l.by), l.says);
  assert.deepEqual(TEACH.can[1].flatMap((l) => (TOOLS.includes(l.by) ? [l.by] : [])).sort(), [...TOOLS].sort());
  // before: her first end stood until `see`. She looks at a picture that he gives her since she takes one (`toss`); the place See is more than that
  assert.deepEqual(TEACH.ends[1].map((l) => l.until), ['toss', 'holds', 'push', 'reminders', 'think'], 'and Make opens with what her hands made');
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
