// The parts of Home that need no glass: what stands of a talk, the names of his days, the three layers, what she says when nothing is said.
//   node --test src/glass/home/home.test.ts
/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import type { Reminder, Stands, Thing } from '../../contract/things.ts';
import { ABOUT, GIVES, HOME, NOTES, SEE } from '../../look/words.ts';
import type { ThreadItem } from '../../shell/thread.ts';
import type { Where } from '../../look/places.ts';
import type { Now } from '../her.ts';
import { kept, stretchesOf } from './days.ts';
import { begins, follows, next, NOTHING, says, sentences, shown, stands } from './exchange.ts';
import type { Exchange, Followed } from './exchange.ts';
import { layersOf } from './layers.ts';
import { homeIs, homeSays } from './says.ts';

const shows = (x: Exchange) => [x.older.map((a) => a.lines.join(' ')).join(' / '), x.his, x.hers?.lines.join(' ') ?? '', x.over ? 'over' : ''].join(' | ');
const play = (steps: readonly [string, readonly string[]][], from: readonly string[] = []) => { let x = begins(from); return steps.map(([his, her]) => shows((x = follows(x, { his, her })))); };

test('a talk: his line stands alone, her answer takes its place and grows, and his next line sends it up', () => {
  const none: string[] = [];
  assert.deepEqual(play([['', none], ['One?', none], ['One?', ['A.']], ['One?', ['A.', 'B.']], ['', none], ['Two?', none], ['Two?', ['C.']], ['', none]]), [
    ' |  |  | ', ' | One? |  | ', ' | One? | A. | ', ' | One? | A. B. | ', ' |  | A. B. | over', 'A. B. | Two? |  | ', 'A. B. | Two? | C. | ', 'A. B. |  | C. | over',
  ]);
});
test('what stood there before the talk is none of it, and at most one more older answer is kept than is seen', () => {
  const before = ['Said long ago.'];
  assert.equal(says(follows(begins(before), { his: '', her: before })), false);
  let x = begins([]);
  for (const n of ['1', '2', '3', '4', '5']) { x = follows(x, { his: n, her: [] }); x = follows(x, { his: n, her: [`a${n}`] }); x = follows(x, { his: '', her: [] }); }
  assert.deepEqual(x.older.map((a) => a.lines[0]), ['a2', 'a3', 'a4']);
  assert.equal(new Set([...x.older, x.hers!].map((a) => a.key)).size, 4, 'each keeps its own number, so each is one object on its way up');
});
test('a long sentence of hers is taken apart at its full stops, quotes and all', () => assert.deepEqual(sentences('One, on page two. It says “no.” Then it ends?'), ['One, on page two.', 'It says “no.”', 'Then it ends?']));
test('a list of hers stays a list: the number that begins a line of it ends no sentence', () => {
  assert.deepEqual(sentences('Three things. 1. Milk\n2. Bread, the dark one.\n 3. Ten eggs. Not more than 12. Then come home.'), ['Three things.', '1. Milk\n2. Bread, the dark one.', '3. Ten eggs.', 'Not more than 12.', 'Then come home.']);
});

const at = (iso: string) => new Date(iso).getTime(), line = (when: string): ThreadItem => ({ id: when, who: 'his', text: when, at: at(when), origin: 'history' });
// before: one label a day and no hour anywhere, so nothing told him when something was said, as the thread of his daily app does. The first label of a day
// now carries the hour of its first line, and each later stretch of that day has one with its hour alone
const NOW_AT = at('2026-12-30T11:15:00-05:00'), named = (...when: string[]) => stretchesOf(when.map(line), NOW_AT).map((d) => `${d.name} (${d.lines.length})`);
test('his days begin at five in the morning, and yesterday evening is last night', () => {
  assert.deepEqual(named('2026-12-30T05:01:00-05:00'), ['Today · 5:01 AM (1)']);
  assert.deepEqual(named('2026-12-29T20:02:00-05:00', '2026-12-30T00:40:00-05:00', '2026-12-30T09:00:00-05:00'), ['Last night · 8:02 PM (1)', '12:40 AM (1)', 'Today · 9:00 AM (1)']);
  assert.deepEqual(named('2026-12-30T02:00:00-05:00'), ['Last night · 2:00 AM (1)'], 'past midnight is still that night');
  assert.deepEqual(named('2026-12-29T12:00:00-05:00', '2026-12-29T21:00:00-05:00'), ['Yesterday · 12:00 PM (1)', '9:00 PM (1)'], 'a day that began at noon is no night');
  assert.deepEqual(named('2026-12-27T20:00:00-05:00', '2026-12-24T20:00:00-05:00', '2026-12-20T20:00:00-05:00'), ['Sunday · 8:00 PM (1)', 'Thursday · 8:00 PM (1)', 'December 20 · 8:00 PM (1)']);
  assert.equal(stretchesOf([line('2026-12-30T00:20:00-05:00')], at('2026-12-30T00:40:00-05:00'))[0].name, 'Today · 12:20 AM', 'at midnight the talk of a minute ago is not last night');
});
test('an hour stands only where a stretch of talk begins: after half an hour without a word, or with a new day of his; never at each line', () => {
  assert.deepEqual(named('2026-12-29T21:42:00-05:00', '2026-12-29T21:42:20-05:00', '2026-12-29T22:12:19-05:00', '2026-12-29T22:42:19-05:00', '2026-12-29T22:50:00-05:00'), ['Last night · 9:42 PM (3)', '10:42 PM (2)'], 'counted from the last word, not from the first');
  assert.deepEqual(named('2026-12-30T04:50:00-05:00', '2026-12-30T05:10:00-05:00'), ['Last night · 4:50 AM (1)', 'Today · 5:10 AM (1)']);
  assert.deepEqual(named(), []);
});
test('the last words of a line stay together', () => { assert.equal(kept('Until one. After that they sell out.'), 'Until one. After that they\u00a0sell\u00a0out.'); assert.equal(kept('I have it. Clean words tomorrow morning.'), 'I have it. Clean words tomorrow\u00a0morning.'); assert.equal(kept('Seven it is.'), 'Seven it is.'); });

const thing = (id: string, stands: Stands, night?: string): Thing => ({ id, stands, night, tint: 1, lives: null, line: id, title: id, kind: 'plain', body: { text: '' }, came: { how: 'said', when: '', words: '' } });
const reminder = (id: string, due?: true): Reminder => ({ id, at: 0, says: id, ahead: id, due });
test('three layers, each in her own order; what rests is only there when she says so', () => {
  const l = layersOf({ says: null, reminders: [reminder('bank', true), reminder('van')], rests: 'One more is resting.', things: [thing('a', 'waiting'), thing('b', 'ready'), thing('c', 'now'), thing('d', 'yes'), thing('e', 'done', 'Today'), thing('f', 'failed', 'Today'), thing('g', 'done', 'Last night'), thing('h', 'resting')] }), ids = (xs: readonly { id: string }[]) => xs.map((x) => x.id).join('');
  assert.deepEqual([ids(l.due), ids(l.ahead), ids(l.needs), ids(l.motion), ids(l.resting)], ['bank', 'van', 'bd', 'ca', 'h']);
  assert.deepEqual(l.done.map((d) => `${d.name}: ${ids(d.things)}`), ['Today: ef', 'Last night: g']);
  assert.equal(l.nothing, false);
  assert.equal(layersOf({ says: null, things: [thing('e', 'done')] }).nothing, true, 'what is done is not held');
  assert.equal(layersOf({ says: null, things: [thing('h', 'resting')] }).resting.length, 0);
});
test('done holds what she finished: a page that only lies in a place is not in it, and what failed always is', () => {
  const done = (...things: Thing[]) => layersOf({ says: null, things }).done.flatMap((d) => d.things.map((x) => x.id));
  assert.deepEqual(done(thing('page', 'done'), { ...thing('kept', 'done'), result: { says: 'Kept.' } }, thing('typo', 'done', 'Today'), thing('map', 'failed')), ['kept', 'typo', 'map']);
});

const NOW = { door: 'kept', home: 'open', away: false, keeps: false, can: ['holds'], note: '', late: '', news: false, holds: { says: null, things: [] }, reminds: [], earlier: { lines: [], more: false, loading: false } } as unknown as Now;
test('Home says one thing: what is wrong before what is new, and nothing waits last', () => {
  const text = (n: Partial<Now>) => homeSays({ ...NOW, ...n })?.text;
  assert.equal(text({}), HOME.nothing);
  assert.equal(text({ holds: { says: { text: 'Hers.' }, things: [] } }), 'Hers.');
  assert.equal(text({ news: true, holds: { says: { text: 'Hers.' }, things: [] } }), HOME.news);
  assert.equal(text({ away: true, news: true }), HOME.away);
  assert.equal(text({ away: true, keeps: true }), `${HOME.away} ${HOME.awayKeeps}`);
  assert.equal(text({ door: 'none', away: true }), HOME.noDoor);
  assert.deepEqual(homeSays({ ...NOW, note: NOTES.N9 }), { text: NOTES.N9, quiet: true, phone: true }, 'its handle leads to the iPhone’s Settings');
  const asks = { says: { text: '[Hers?]', more: '[Another] waits.', opens: ['a', 'b'], answers: [{ id: 'later', words: 'Later' }] }, things: [] };
  assert.deepEqual(homeSays({ ...NOW, holds: asks, note: NOTES.N9 }), { ...asks.says, opens: ['a'], more: NOTES.N9, phone: true }, 'her question and its answers stay; the note stands under it, in the place of her second sentence and of what that one led to');
  assert.deepEqual(homeSays({ ...NOW, holds: asks, note: NOTES.N17 }), { ...asks.says, opens: ['a'], more: NOTES.N17, door: true }, 'a handle of her own sentence leads to her thing (Home.tsx asks for that first), one of the note to her door');
  assert.equal(homeSays({ ...NOW, holds: asks }), asks.says);
  assert.equal(text({ holds: asks, note: NOTES.N16, away: true }), NOTES.N16);
  assert.equal(text({ can: [] }), undefined, 'a build that names nothing she holds never says that nothing waits');
  const NOON = Date.parse('2027-01-02T17:00:00Z'), ring = (id: string, h: number, body: string) => ({ id, at: NOON + h * 3_600_000, title: 'Her', body }), reminds = [ring('r1', -0.1, 'Over already.'), ring('r2', 5, 'Call the bank.'), ring('r3', 26, 'Water the fern.')];
  assert.deepEqual(homeSays({ ...NOW, reminds }, NOON), { text: HOME.nothing, next: { hour: '5:00 PM', says: 'Call the bank.' } }, 'under it stands what she reminds him of next, and never one whose hour is over');
  assert.deepEqual(homeSays({ ...NOW, reminds }, NOON + 6 * 3_600_000), { text: HOME.nothing, next: { hour: 'Tomorrow, 2:00 PM', says: 'Water the fern.' } });
  assert.equal(homeSays({ ...NOW, reminds, holds: asks }), asks.says, 'where something waits on him, only that');
});
test('how home is, behind her name: it does not answer only where he has given her a way there', () => {
  const is = (x: Partial<Now>) => homeIs({ door: 'kept', home: 'closed', ...x });
  assert.deepEqual([is({ home: 'open' }), is({}), is({ door: 'none' }), is({ door: 'unread' })], [ABOUT.answers, ABOUT.silent, ABOUT.lost, ABOUT.notRead]);
  assert.ok(HOME.noDoor.startsWith(ABOUT.lost), 'and it is what she says on Home');
});
test('after a silent talk, exactly one note stands on Home, and none beside her late answer', () => {
  const silent = begins([]), talked = follows(follows(silent, { his: 'One?', her: [] }), { his: '', her: ['A.'] }), hers = { says: { text: 'Hers?' }, things: [] };
  const beside = (x: Exchange, n: Partial<Now>) => (shown(x, true, n.open ?? false) && n.note ? 1 : 0);      // the talk's own copy of it
  const notes = (x: Exchange, n: Partial<Now>) => { const h = n.open || says(x) ? null : homeSays({ ...NOW, ...n }); return beside(x, n) + [h?.text, h?.more].filter((t) => t === n.note).length; };
  const note = NOTES.N1, waits = { id: 'a1', action: 'Put this change in', target: 'recipes: two lists are one now.', stands: 'asks' } as const;
  assert.equal(homeSays({ ...NOW, can: ['holds'], ask: waits }), null, 'a card waits for his yes: nothing says that nothing waits');
  assert.deepEqual([homeSays({ ...NOW, ask: waits, late: 'I have joined the lists.' })?.text, homeSays({ ...NOW, ask: waits, note })?.text], ['I have joined the lists.', note], 'what she has for him still stands over it');
  const cases: Partial<Now>[] = [{ note }, { note, news: true }, { note, late: 'Late.' }, { note, holds: hers }, { note, away: true }];
  for (const n of cases) for (const x of [silent, talked]) for (const open of [false, true]) assert.equal(notes(x, { ...n, open }), 1, JSON.stringify([n, open, says(x)]));
  assert.equal(beside(silent, { note, late: 'Late.' }), 0, 'nothing lies on her late answer: the note stands under it');
  assert.equal(shown(silent, false, false), true, 'in a place it is the talk that shows a note');
});

// the moments of a talk, as her side tells them, one after the other: what stands on the glass after the last of them
const LISTENS = { open: true, state: 'listening' } as const, SILENT = { note: NOTES.N12 }, told = new Map<Partial<Now>, Now>();
const moment = (n: Partial<Now>) => { let m = told.get(n); if (!m) told.set(n, (m = { ...NOW, his: '', her: [], open: false, state: 'idle', ...n } as Now)); return m; };
const goes = (from: Followed, ...steps: [Partial<Now>, Where, writes?: true][]) => steps.reduce((s, [n, at, writes = false]) => next(s, moment(n), at, writes), from);
const ONE: [Partial<Now>, Where][] = [[LISTENS, 'teach'], [{ ...LISTENS, state: 'thinking', his: 'One?' }, 'teach'], [{ ...LISTENS, state: 'speaking', his: 'One?', her: ['A.'] }, 'teach'], [LISTENS, 'teach']];
// before: Home, a place and the talk on the glass each followed it for themselves. A talk that he carried Home was a new one there: ended by his silence it left her answer and Home's
// own sentence, the same note, in one spot, and nobody could read either (Dec 27, seen in the kept build)
test('a talk begun in a place, carried Home and ended by his silence: her answer has come along, so the note stands under it once, and Home\'s own sentence waits', () => {
  const home = goes(NOTHING, ...ONE, [LISTENS, 'home'], [SILENT, 'home']);
  assert.deepEqual([says(home.x), home.x?.hers?.lines, home.x?.over], [true, ['A.'], true]);
  assert.equal(says(goes(home, [LISTENS, 'home'], [{}, 'home']).x), false, 'the End of the next talk takes it along');
  assert.equal(goes(home, [SILENT, 'teach']).x, null, 'and so does a step to another place');
  const once = next(home, moment(SILENT), 'home', false);
  assert.equal(once, home, 'where nothing has happened it is the same object: no part of the glass is drawn anew for it');
});
// before: a place cleared its ground only while a talk was open. The note came with the end of the talk, and with it all the lines of the page came back under her answer and the note
test('a place clears its ground for as long as something of a talk stands there: from his first line on, over the end of the talk by his silence, until it has gone', () => {
  const s = ONE.map((_, i) => goes(NOTHING, ...ONE.slice(0, i + 1))), on = (f: Followed, note = '') => stands(f.x, note);
  assert.deepEqual(s.map((f) => on(f)), [false, true, true, true], 'nothing is said yet; his line; her answer; she listens again');
  const silent = goes(s[3], [SILENT, 'teach']);
  assert.equal(on(silent, NOTES.N12), true, 'her answer and the note under it');
  assert.equal(on(goes(s[0], [{ note: NOTES.N1 }, 'teach']), NOTES.N1), true, 'nobody said a word: the note alone');
  assert.equal(on(goes(s[3], [{}, 'teach'])), false, 'End takes all of it along');
  assert.equal(on({ ...silent, x: null }, NOTES.N12), false, 'he has touched the page (Page.tsx)');
  assert.equal(on(goes({ ...silent, x: null }, [{ ...SILENT }, 'teach']), NOTES.N12), false, 'and it does not come back');
  assert.equal(on(goes(silent, [LISTENS, 'teach'])), true, 'in his next talk there her last words stay until his line');
  const wrote = goes(NOTHING, [{}, 'teach', true], [{ his: 'One?', state: 'thinking' }, 'teach', true], [{ his: 'One?', her: ['A.'] }, 'teach', true], [{ his: 'One?', her: ['A.'] }, 'teach']);
  assert.equal(on(wrote), true, 'what he wrote and her answer stay for a while after the keyboard has gone');
});
// before: a note stood in a place only after a talk there. She had what he showed her, or his camera was off, and See said nothing
test('in See her word about what he shows her stands there without a talk, from the moment she says it; in no other place, and nothing else does', () => {
  const on = (note: string, at: Where, came: Where = at) => stands(goes(NOTHING, [{}, came], [{ note }, at]).x, note);
  for (const note of [SEE.has, ...Object.values(GIVES.not), NOTES.N18]) assert.deepEqual([on(note, 'see'), on(note, 'teach')], [true, false], note);
  assert.equal(on(GIVES.not.away, 'see', 'home'), false, 'it stood on Home already, and there it was hers');
  assert.equal(on(NOTES.N7, 'see'), false);
  const has = goes(NOTHING, [{}, 'see'], [{ note: SEE.has }, 'see']);
  assert.deepEqual(goes(has, [{ ...LISTENS, note: SEE.has }, 'see']).x, has.x, 'she begins to listen, and it stands there as it was');
  assert.equal(goes(has, [{}, 'see']).x, null, 'he looks for the next one');
  assert.equal(stands(goes({ ...has, x: null }, [{ note: SEE.has, news: true }, 'see']).x, SEE.has), false, 'and once he has touched the page it does not come back');
});
