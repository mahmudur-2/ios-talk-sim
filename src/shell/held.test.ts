// What her hands made, on his phone (held.ts): what counts as a thing, what a touch of his does and when it has an answer, what Home says of it, and where a file comes from. On a scripted line and
// a clock that the test turns. Made-up data only.
//   node --test src/shell/held.test.ts
/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import type { Held, Thing } from '../contract/things.ts';
import { handlesOf, plain } from '../glass/handles.ts';
import { HOLDS } from '../look/words.ts';
import { HIGH } from '../talk/held-look.ts';
import { makeHeldStub, THINGS } from '../talk/held-stub.ts';
import type { Made } from '../talk/held-stub.ts';
import { parseNeed } from '../talk/needs.ts';
import { AGAIN_MS, ANSWER_MS, FIRST_MS, fileOf, LATER_MS, makeHeld, MOST, thingsOf } from './held.ts';
import type { FileFetch } from './held.ts';
import type { Door } from './shell.ts';

const DOOR: Door = { address: 'https://door.example/', clientId: 'made-up-id.access', clientSecret: 'made-up-secret' }, made = (id: string) => THINGS.find((x) => x.id === id)!;
type Act = { type: 'act'; n: number; on: string; does: string };
function rig(o: { told?: string; fetch?: FileFetch } = {}) {
  const sent: Act[] = [], timers = new Set<{ ms: number; f: () => void }>(), at = { ms: 1_000_000, open: true, told: o.told ?? '', door: DOOR as Door | null }, seen: Held[] = [], hers = makeHeldStub();
  const side = makeHeld({
    door: () => at.door, send: (j) => { if (at.open) sent.push(j as Act); return at.open; }, told: { read: () => at.told, write: (s) => { at.told = s; } }, fetch: o.fetch, now: () => at.ms,
    clock: (ms, f) => { const t = { ms, f }; timers.add(t); return () => timers.delete(t); },
  });
  side.watch((h) => seen.push(h));
  const list = (things: readonly unknown[]) => side.receive({ type: 'holds', things: [...things] }), hello = (...abilities: string[]) => side.receive({ type: 'hello', abilities });
  const late = (ms?: number) => { for (const t of [...timers]) if (ms === undefined || t.ms === ms) { timers.delete(t); t.f(); } }, x = (id: string) => side.now().things.find((t) => t.id === id);
  let n = 0;
  return { side, sent, seen, at, hers, timers, list, hello, late, x, act: (on: string, does: string) => side.act({ on, does, n: ++n }), up: (things: readonly unknown[] = THINGS) => { hello('talk', 'holds'); list(things); }, answers: () => list(hers.act(sent.at(-1)!)) };
}

test('her list, whole: seven things in her order, each in the shape the screens draw, and the files know whose they are', () => {
  const all = thingsOf(THINGS), page = all.find((x) => x.id === 'H4')! as Extract<Thing, { kind: 'made' }>;
  assert.deepEqual(all.map((x) => `${x.id} ${x.kind} ${x.stands}`), ['H7 plain now', 'H6 change yes', 'H5 plain failed', 'H4 made done', 'H3 plain done', 'H2 change done', 'H1 answer done']);
  assert.deepEqual([page.picture, page.body.sight, page.open], ['H4/look.jpg', { picture: 'H4/look.jpg', high: HIGH }, { file: 'H4/page.html', what: 'page' }]);
  assert.deepEqual(all[1].asks, { by: 'slide', words: 'Put it in' });
  assert.deepEqual([all[4].answers, all[5].result, all[5].receipt?.back, all[0].steps?.length], [[{ id: 'back', words: 'Put it back in' }], { says: 'It’s in.', undo: 'touch' }, 'touch', 2]);
});

test('a name that her side cut after a whole word says that it goes on; one that is a name of its own stays as it is', () => {
  assert.equal(thingsOf([made('H7')])[0]!.title, 'Go through the whole shop and tell …');
  assert.equal(thingsOf([{ ...made('H7'), title: 'Go through the whole shop and tell me what is still not done' }])[0]!.title, 'Go through the whole shop and tell me what is still not done');
  assert.equal(thingsOf([made('H6')])[0]!.title, 'A typo in the header');
});

test('a broken thing is left out and never the whole list; a kind nobody knows here, or a body that lacks what its view needs, is shown plainly', () => {
  const base = made('H2'), bad: unknown[] = [null, 7, 'x', [], {}, { ...base, id: '' }, { ...base, id: '../etc' }, { ...base, title: ' ' }, { ...base, line: 3 }, { ...base, stands: 'gone' }];
  assert.deepEqual(thingsOf([...bad, made('H1')]).map((x) => x.id), ['H1']);
  const kinds = thingsOf([{ ...base, kind: 'hologram', body: { text: 'Here.' } }, { ...base, id: 'a', body: { before: { words: [] }, after: 3 } }, { ...made('H4'), id: 'b', body: { sight: { picture: '../key', high: 2 } } }, { ...base, id: 'c', kind: 'pick', body: null }, { ...base, id: 'd', kind: 'made', body: { sight: { picture: 'look.jpg', high: -1 } } }]);
  assert.deepEqual(kinds.map((x) => [x.kind, (x.body as { text: string }).text]), [['plain', 'Here.'], ['plain', ''], ['plain', ''], ['plain', ''], ['plain', '']]);
  assert.ok(kinds.every((x) => x.title === base.title || x.id === 'b'), 'with its title, her sentence and its proof');
  const odd = thingsOf([{ ...base, tint: 9, string: 'x', lives: 'moon', came: null, proof: 'yes', asks: { by: 'shout', words: 'x' }, answers: [{ id: 'a b', words: 'x' }], result: {}, receipt: {}, open: { file: '/etc/passwd', what: 'page' }, touch: 'sent' }])[0];
  assert.deepEqual([odd.tint, odd.string, odd.lives, odd.came, odd.proof, odd.asks, odd.answers, odd.result, odd.receipt, odd.open, odd.touch], [1, undefined, null, { how: 'said', when: '', words: '' }, undefined, undefined, undefined, undefined, undefined, undefined, undefined]);
  assert.equal(thingsOf([...THINGS, ...THINGS]).length, 7, 'an id that comes twice is one thing');
  assert.equal(thingsOf(Array.from({ length: 60 }, (_, i) => ({ ...base, id: `H${i}` }))).length, MOST);
  assert.equal(parseNeed('{"type":"holds","things":5}'), null);
  assert.deepEqual(parseNeed('{"type":"holds","things":[1]}'), { type: 'holds', things: [1] });
});

test('text stays text: a bracket in her words makes no handle, and is there to read', () => {
  const x = thingsOf([{ ...made('H2'), line: 'The page [slug].tsx and prices[0] are right.', receipt: { ...(made('H2').receipt as object), touched: ['[slug].tsx'] } }])[0];
  assert.deepEqual([handlesOf(x.line), plain(x.line)], [[], 'The page [slug].tsx and prices[0] are right.']);
  assert.equal(plain(x.receipt!.touched[0]), '[slug].tsx');
  assert.deepEqual(handlesOf(`${x.line}  [Undo]`), ['Undo'], 'the one that the app puts behind it is one');
});

test('there is nothing until she names it, and nothing any more when she does not, or when his door is another one', () => {
  const r = rig();
  r.list(THINGS);
  assert.deepEqual(r.side.now(), { says: null, things: [] }, 'a list without the name counts for nothing');
  r.up();
  assert.equal(r.side.now().things.length, 7);
  r.hello('talk');
  assert.deepEqual([r.side.now().things.length, r.seen.at(-1)!.things.length], [0, 0]);
  r.up(); r.side.forget();
  assert.deepEqual([r.side.now().things.length, r.seen.at(-1)!.things.length], [0, 0]);
});

test('his yes goes out once and is seen at once; the next list in which that very thing stands otherwise is the answer, and one of the job beside it is none', () => {
  const r = rig();
  r.up(); r.act('H6', 'yes');
  assert.deepEqual(r.sent.map(({ on, does }) => `${does} ${on}`), ['yes H6']);
  assert.equal(r.x('H6')!.touch, 'sent');
  r.list(THINGS.map((x) => (x.id === 'H7' ? { ...x, line: 'Reading the last page.', steps: ['Reading the last page.'] } : x)));
  assert.deepEqual([r.x('H6')!.touch, r.x('H7')!.line], ['sent', 'Reading the last page.'], 'her hands go on with something else meanwhile');
  r.answers();
  assert.deepEqual([r.x('H6')!.touch, r.x('H6')!.stands, r.x('H6')!.result, r.timers.size], [undefined, 'done', { says: 'It’s in.', undo: 'touch' }, 0]);
  r.act('H6', 'undo'); r.answers();
  assert.deepEqual([r.x('H6')!.result, r.x('H6')!.answers], [{ says: 'Taken back.' }, [{ id: 'back', words: 'Put it back in' }]]);
  r.act('H6', 'back'); r.answers();
  assert.deepEqual([r.x('H6')!.result?.undo, new Set(r.sent.map((a) => a.n)).size], ['touch', 3], 'each touch has a number of its own');
});

test('the numbers go on over a new start of the app: her side remembers them, and his first touch of the day is no old one', () => {
  const a = rig(), b = rig();
  b.at.ms += 60_000;
  const later = makeHeld({ door: () => DOOR, send: (j) => { b.sent.push(j as Act); return true; }, now: () => b.at.ms, clock: () => () => {} });
  a.up(); a.act('H6', 'yes');
  later.receive({ type: 'hello', abilities: ['holds'] }); later.receive({ type: 'holds', things: [...THINGS] }); later.act({ on: 'H6', does: 'yes', n: 1 });
  assert.ok(Number.isInteger(a.sent[0].n) && b.sent[0].n > a.sent[0].n);
});

test('a touch that did nothing says why, and can be made again; the reason is no mark of a later state', () => {
  const r = rig();
  r.up(); r.hers.no('It didn’t go in: the file is open in another program.'); r.act('H6', 'yes'); r.answers();
  assert.deepEqual([r.x('H6')!.touch, r.x('H6')!.stands, !!r.x('H6')!.asks, r.x('H6')!.result?.says], ['not', 'yes', true, 'It didn’t go in: the file is open in another program.']);
  r.act('H6', 'yes');
  assert.equal(r.x('H6')!.touch, 'sent');
  r.answers();
  assert.deepEqual([r.x('H6')!.touch, r.x('H6')!.result?.says], [undefined, 'It’s in.']);
  r.hers.no('That file has changed since.'); r.act('H2', 'undo'); r.answers();
  assert.deepEqual([r.x('H2')!.touch, r.x('H2')!.result], ['not', { says: 'That file has changed since.', undo: 'touch' }]);
  r.act('H2', 'undo'); r.answers();
  assert.deepEqual([r.x('H2')!.touch, r.x('H2')!.result?.says], [undefined, 'Taken back.']);
});

test('no answer: after the whole time he has the thing as it stands; and where nothing came at all, home was not reached', () => {
  const r = rig();
  r.up(); r.act('H6', 'yes');
  assert.deepEqual([...r.timers].map((t) => t.ms), [ANSWER_MS]);
  r.list(THINGS); r.late();
  assert.equal(r.x('H6')!.touch, undefined, 'a list came, and in it nothing is said of his touch');
  r.act('H6', 'yes'); r.late();
  assert.equal(r.x('H6')!.touch, 'away');
  r.at.open = false; r.act('H2', 'undo');
  assert.equal(r.x('H2')!.touch, 'sent', 'the line may be back in a moment');
  r.late();
  assert.equal(r.x('H2')!.touch, 'away');
});

test('the line breaks after his touch: where the first list of the new line shows the thing as it stood, the same touch goes out again under the same number; where it stands otherwise nothing does', () => {
  const r = rig();
  r.up(); r.act('H6', 'yes');
  const [first] = r.sent;
  r.hello('talk', 'holds');
  assert.equal(r.sent.length, 1, 'not before her list');
  r.act('H2', 'undo');
  assert.equal(r.sent.length, 1, 'nor does a new one go out between the two');
  r.list(THINGS);
  assert.deepEqual([r.sent.length, r.sent[1].on, r.x('H6')!.touch], [2, 'H2', 'sent'], 'what never went out goes out now; she may still be at work on the other one');
  r.late(AGAIN_MS);
  assert.deepEqual([r.sent.length, r.sent[2], r.x('H6')!.touch], [3, first, 'sent']);
  r.hers.act(first); r.list(r.hers.act(first));
  assert.deepEqual([r.hers.acts().length, r.x('H6')!.result?.says, r.x('H2')!.touch], [1, 'It’s in.', 'sent'], 'it counted once');
  // it was done before the line broke; or she has made another thing of it since, to which he never said yes
  for (const then of [(s: ReturnType<typeof rig>) => s.hers.act(s.sent[0]), () => THINGS.map((x) => (x.id === 'H6' ? { ...x, asks: { by: 'slide', words: 'Put it in', says: 'It also deletes old.html.' } } : x))]) {
    const s = rig();
    s.up(); s.act('H6', 'yes'); const list = then(s);
    s.hello('talk', 'holds'); s.list(list);
    assert.deepEqual([s.x('H6')!.touch, s.sent.length], [undefined, 1]);
  }
});

test('her hello alone, in the middle of an open line, holds no touch of his up: it goes out behind her list, or by itself a moment later', () => {
  const r = rig();
  r.up(); r.hello('talk', 'holds', 'reminders');
  r.act('H6', 'yes');
  assert.deepEqual([r.sent.length, r.x('H6')?.touch], [0, 'sent'], 'her list may be on its way');
  r.late(FIRST_MS);
  assert.deepEqual(r.sent.map((a) => [a.on, a.does]), [['H6', 'yes']], 'before: it never went out, and after ten seconds he read that home was not reached');
  r.up(); r.hello('talk', 'holds'); r.act('H4', 'undo'); r.list(THINGS);
  assert.deepEqual(r.sent.map((a) => a.on), ['H6', 'H4'], 'and behind her list at once');
});

test('what he throws away is gone at once, and goes out until she has heard it; a thing that she no longer holds takes no touch', () => {
  const r = rig();
  r.up(); r.at.open = false; r.act('H6', 'gone');
  assert.equal(r.x('H6'), undefined);
  r.late();
  assert.deepEqual([r.x('H6'), r.sent.length], [undefined, 0], 'home is away, and he does not see it again');
  r.at.open = true; r.hello('talk', 'holds'); r.list(THINGS);
  assert.deepEqual([r.x('H6'), r.sent.map((a) => a.does)], [undefined, ['gone']]);
  r.answers();
  assert.deepEqual([r.side.now().things.length, r.timers.size], [6, 0]);
  r.act('H6', 'yes');
  assert.equal(r.sent.length, 1);
});

test('what is in motion or waits for him has a point in her light, one by itself, and keeps its place; what is finished has none', () => {
  const r = rig();
  r.up();
  const at = () => Object.fromEntries(r.side.now().things.filter((x) => x.string).map((x) => [x.id, x.string])), was = at();
  assert.deepEqual([Object.keys(was).sort(), new Set(Object.values(was)).size], [['H6', 'H7'], 2]);
  r.list([{ ...made('H6'), id: 'H8' }, ...THINGS]);
  assert.deepEqual([at().H6, at().H7, new Set(Object.values(at())).size], [was.H6, was.H7, 3]);
  r.list(THINGS.map((x) => (x.id === 'H7' ? { ...x, string: was.H6 } : x)));
  assert.deepEqual([at().H7, at().H6 === was.H6], [was.H6, false], 'where she says one herself, that one counts');
  r.list(Array.from({ length: 9 }, (_, i) => ({ ...made('H6'), id: `H${i}` })));
  assert.equal(Object.keys(at()).length, 5);
});

test('Home says what waits for his yes, then what is new to him, one at a time; what he opened or put off is no news any more, and that outlives the app', () => {
  const r = rig(), says = () => { const s = r.side.now().says; return s && [s.text, s.more, s.answers?.map((a) => a.opens ?? a.words).join(' ')]; };
  r.up();
  assert.deepEqual(says(), [made('H6').line, HOLDS.waits, 'H6 Later']);
  r.act('home', 'later');
  assert.deepEqual(says(), [made('H5').line, undefined, 'H5 Later'], 'put off for now');
  r.act('H5', 'seen');
  assert.equal(says(), null, 'the first time only the newest of what was finished before is news');
  r.hers.act({ n: 1, on: 'H7', does: 'x' });
  const ready = THINGS.map((x): Made => (x.id === 'H7' ? { ...x, stands: 'done', line: 'Three points are open.', result: { says: 'Found out.' } } : x));
  r.act('H7', 'seen'); r.list(ready);
  assert.deepEqual(says(), ['Three points are open.', undefined, 'H7 Later'], 'he looked at it while she was at it; that it is done is new');
  const again = rig({ told: r.at.told });
  again.up(ready);
  assert.deepEqual(again.side.now().says?.text, made('H6').line);
  again.act('H6', 'yes');
  assert.equal(again.side.now().says?.text, 'Three points are open.', 'what he has just said yes to does not ask again');
  r.at.ms += LATER_MS + 1; r.act('H7', 'seen');
  assert.equal(says()?.[0], made('H6').line, 'later has come');
  assert.deepEqual(r.sent, [], 'none of this is her matter');
});

test('a file comes from her door with the two headers, once; what is no answer of hers is none, and is asked for again', async () => {
  const asked: { url: string; headers: Record<string, string> }[] = [], says: Partial<{ ok: boolean; url: string; text: string; bytes: number[] }>[] = [];
  const r = rig({ fetch: async (url, { headers }) => { asked.push({ url, headers }); const s = says.shift(); if (!s) throw new Error('offline'); return { ok: s.ok ?? true, url: s.url ?? url, text: async () => s.text ?? '', arrayBuffer: async () => new Uint8Array(s.bytes ?? []).buffer as ArrayBuffer }; } });
  r.up();
  assert.equal(r.side.file('file:///made-up/small.jpg'), 'file:///made-up/small.jpg', 'what he gives her is its own address');
  says.push({ bytes: [0xff, 0xd8, 1] });
  const look = fileOf('H4', 'look.jpg'), comes = r.side.file(look);
  assert.equal(r.side.file(look), comes, 'two who ask wait for one');
  assert.equal(await comes, 'data:image/jpeg;base64,/9gB');
  assert.equal(r.side.file(look), 'data:image/jpeg;base64,/9gB', 'from then on it is there at once');
  assert.deepEqual(asked, [{ url: 'https://door.example/companion/thing/H4/look.jpg', headers: { 'CF-Access-Client-Id': DOOR.clientId, 'CF-Access-Client-Secret': DOOR.clientSecret } }]);
  const page = fileOf('H4', 'page.html');
  says.push({ ok: false }, { text: '<html>Sign in</html>', url: 'https://login.example/' }, { text: '' }, { text: '<p>Hers.</p>' });
  for (const is of [null, null, null, '<p>Hers.</p>', '<p>Hers.</p>']) assert.equal(await r.side.file(page), is);
  assert.equal(asked.length, 5);
  assert.equal(await r.side.file('H4/none.jpg'), null, 'offline');
  r.list(THINGS.filter((x) => x.id !== 'H4')); says.push({ text: '<p>New.</p>' });
  assert.equal(await r.side.file(page), '<p>New.</p>', 'with the thing its files are gone from memory');
  r.at.door = null; r.side.forget();
  assert.equal(await r.side.file(page), null);
});
