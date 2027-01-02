// The parts of the glass that need no glass: the notes, the even lines, the loudness, the contrast of its words, and that the app never holds the pretend one.
//   node --test src/glass/glass.test.ts
/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { DRESS } from '../look/dress.ts';
import { HANDS } from '../look/letters.ts';
import { bar, fly, page, slide } from '../look/measures.ts';
import { FIRST_LINES, NOTES } from '../look/words.ts';
import { PLACES } from '../look/places.ts';
import { THEMES, THEME_IDS } from '../look/themes.ts';
import type { Colors } from '../look/themes.ts';
import * as core from '../shell/talk.ts';
import type { Sound, SoundEvent } from '../sound/port.ts';
import type { Piece } from '../talk/talk-line.ts';
import { arc } from './arc.ts';
import { carried, goesBack, seatDoes, SHEETS } from './back.ts';
import { balanced } from './balance.ts';
import { edgeOf } from './edge.ts';
import { groundAt } from './ground.ts';
import { atoms, tied } from './handles.ts';
import { noteOf } from './her.ts';
import type { Over } from './here.ts';
import { over, thin } from './light/paint.ts';
import { coat, loudness } from './loud.ts';
import { pointsOf } from './points.ts';
import { isHome } from './yes.ts';
import type { Five, Thing } from '../contract/things.ts';

test('every note of the talk has her sentence here, and no sentence stands without a note', () => {
  const said = Object.keys(core).filter((k) => /^N\d+$/.test(k)).sort();
  assert.ok(said.length >= 18);
  assert.deepEqual(Object.keys(NOTES).sort(), said);
  for (const k of said) assert.equal(noteOf((core as Record<string, unknown>)[k] as string), NOTES[k as keyof typeof NOTES]);
  assert.equal(noteOf('a sentence of hers'), 'a sentence of hers', 'anything else goes through as it is');
});

test('every place has its first line', () => assert.deepEqual(Object.keys(FIRST_LINES).sort(), PLACES.map((p) => p.id).sort()));

test('her small light over what lies on the page: one step back over her own sheets, in an open talk too; over a thing that is open, and on the stand, she hears him', () => {
  const thing: Over = { thing: 'harbor' }, receipt: Over = { thing: 'harbor', receipt: true }, all: readonly Over[] = [null, 'earlier', 'holds', 'names', 'answer', 'about', 'door', 'about-door', 'stand', thing, receipt];
  assert.deepEqual(all.filter((o) => goesBack(o, false)), ['earlier', 'holds', 'names', 'answer', 'about', 'door', 'about-door']);
  assert.deepEqual(all.filter((o) => goesBack(o, true)), ['earlier', 'answer', 'about', 'door', 'about-door'], 'and the talk goes on as it was');
  assert.deepEqual(all.filter((o) => SHEETS.includes(o)), ['answer', 'about', 'door', 'about-door'], 'a talk that begins from outside takes these down, and no thing he looks at');
});

test('lines end evenly: no more of them than needed, none too wide, each word once and in order', () => {
  const wide = (l: number[], w: number[]) => l.reduce((n, i) => n + w[i], 0) + 5 * (l.length - 1);
  assert.deepEqual(balanced([50, 60, 20], 5, 400), [[0, 1, 2]]);
  assert.deepEqual(balanced([100, 100, 100, 20], 5, 320), [[0, 1], [2, 3]], 'one stray word never ends a line');
  let seed = 7;
  const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 300; k++) {
    const w = Array.from({ length: 1 + Math.floor(chance() * 24) }, () => 12 + chance() * 130), lines = balanced(w, 5, 336);
    assert.deepEqual(lines.flat(), w.map((_, i) => i));
    let plain = 1, at = -5;
    for (const x of w) { if (at + 5 + x > 336) { plain++; at = x; } else at += 5 + x; }
    assert.equal(lines.length, plain);
    for (const l of lines) assert.ok(wide(l, w) <= 336.001);
  }
});

test('a short handle stays in one line, a long one may break, and one that no line can hold breaks too', () => {
  const words = atoms('Or ask me to [explain something], or to [test an idea].'), tie = tied(words), w = words.map((x) => 8 * x.map((p) => p.t).join('').length), at = (s: string) => words.findIndex((x) => x[0].t.startsWith(s));
  for (let max = 170; max < 420; max += 7) for (const l of balanced(w, 5, max, tie)) for (const [a, b] of [['explain', 'something'], ['test', 'an'], ['an', 'idea']]) assert.equal(l.includes(at(a)), l.includes(at(b)), `${a} ${b} at ${max}`);
  assert.ok(!tied(atoms('[one two three four five]')).some(Boolean), 'five words may break');
  assert.ok(!tied(atoms('[one] [two]')).some(Boolean), 'two handles are not one');
  assert.deepEqual(balanced([100, 100], 5, 120, [false, true]), [[0], [1]]);
});

test('the point that travels starts and ends where it is told, and bows upward by no more than the lists say', () => {
  for (const [ax, ay, bx, by] of [[197, 458, 307, 315], [307, 315, 52, 788], [100, 100, 100, 500], [300, 700, 300, 90]]) {
    assert.deepEqual([arc(ax, ay, bx, by, 0), arc(ax, ay, bx, by, 1).map((v) => +v.toFixed(6))], [[ax, ay], [bx, by]]);
    const far = Math.hypot(bx - ax, by - ay), [x, y] = arc(ax, ay, bx, by, 0.5), off = Math.hypot(x - (ax + bx) / 2, y - (ay + by) / 2);
    assert.ok(off <= fly.most + 1e-9 && off <= far * fly.bow + 1e-9 && off > 0);
    assert.ok(y <= (ay + by) / 2 + 1e-9, 'it bows upward');
  }
  assert.deepEqual(arc(5, 5, 5, 5, 0.5), [5, 5]);
});

// before: a knob that he let go 39 px short of its end took his yes, and what he saw was empty track
test('his yes: the knob of a slide is home or it is not, and letting go says what he sees', () => {
  const far = 289, to = (a: number, b: number) => Array.from({ length: Math.abs(b - a) + 1 }, (_, i) => a + Math.sign(b - a) * i), near = far - slide.near, out = far - slide.out;
  const lets = (...ways: number[]) => { let home = false, ticks = 0; for (const way of ways) { const is = isHome(way, far, home); if (is && !home) ticks++; home = is; } return `${home ? 'yes' : 'no'}, ${ticks} ticks`; };
  assert.equal(lets(...to(0, far)), 'yes, 1 ticks');
  assert.equal(lets(...to(0, near + 1)), 'yes, 1 ticks', 'he stops 39 px short to think: the knob went home before that');
  assert.equal(lets(...to(0, near)), 'no, 0 ticks');
  assert.equal(lets(...to(0, far), ...to(far, out + 1)), 'yes, 1 ticks', 'a little way back it is still home');
  assert.equal(lets(...to(0, far), ...to(far, out)), 'no, 1 ticks', 'pulled back further it comes out again');
  assert.equal(lets(...to(0, far), ...to(far, 0), ...to(0, far)), 'yes, 2 ticks');
  assert.equal(lets(...to(0, near), ...Array.from({ length: 30 }, (_, i) => near + (i % 2 ? 3 : -3))), 'yes, 1 ticks', 'a thumb that trembles there feels one tick, not thirty');
  const part = fs.readFileSync('src/glass/Slide.tsx', 'utf8');
  assert.match(part, /\.onEnd\(\(_e, whole\) => \{ if \(whole && home\.value\) scheduleOnRN\(taken\); else /, 'only a knob that is home is his yes, and none that the phone took from him');
  assert.equal(part.match(/\btaken\(\)|\(taken\)/g)?.length, 2, 'nothing else says yes than the end of the slide, and the touch of a voice that reads the screen');
});

const tone = (level: number, ms: number, rate = 16_000) => { const s = new Int16Array((ms * rate) / 1000); for (let i = 0; i < s.length; i++) s[i] = level * Math.sin((2 * Math.PI * 200 * i) / rate); return s.buffer as ArrayBuffer; };
test('loudness: nothing for silence, more for a louder voice, never above one', () => {
  assert.deepEqual(loudness(tone(0, 40), 16_000), [0, 0]);
  const [soft] = loudness(tone(400, 20), 16_000), [voice] = loudness(tone(3000, 20), 16_000), [shout] = loudness(tone(32000, 20), 16_000);
  assert.ok(soft > 0 && soft < voice && voice < shout && shout === 1);
});

test('the coat round the sound changes nothing that goes through it, and tells which piece of hers plays now', async () => {
  const calls: string[] = [], hers: (string | null)[] = [], his: number[] = [], heard: SoundEvent[] = [];
  let tells: (e: SoundEvent) => void = () => {};
  const real: Sound = { open: async () => { calls.push('open'); return { ok: true, out: 'speaker' }; }, close: () => { calls.push('close'); }, mic: (o) => { calls.push(`mic ${o}`); }, play: (p) => { calls.push(`play ${p.id}`); }, halt: () => { calls.push('halt'); }, listen: (f) => { tells = f; return () => { calls.push('deaf'); }; } };
  const s = coat(real, { his: (l) => his.push(l), hers: (v) => hers.push(v && v.piece) }), piece = (id: number): Piece => ({ turn: 1, id, seq: 1, sampleRate: 24_000, pcm: tone(3000, 60, 24_000) }) as Piece;
  const stop = s.listen((e) => heard.push(e));
  await s.open(); s.mic(true); tells({ type: 'frame', pcm: tone(3000, 20) } as SoundEvent);
  s.play(piece(1)); s.play(piece(2));
  tells({ type: 'ended', turn: 1, id: 1, seq: 1 } as SoundEvent); tells({ type: 'ended', turn: 1, id: 2, seq: 1 } as SoundEvent);
  s.play(piece(3)); s.halt(); s.mic(false); s.close(); stop();
  assert.deepEqual(calls, ['open', 'mic true', 'play 1', 'play 2', 'play 3', 'halt', 'mic false', 'close', 'deaf']);
  assert.deepEqual(heard.map((e) => e.type), ['frame', 'ended', 'ended']);
  assert.deepEqual(hers, ['1.1.1', '1.2.1', null, '1.3.1', null]);
  assert.ok(his[0] > 0 && his.at(-1) === 0);
});

test('the pretend one is not in the app: nothing the app starts with leads out of this folder', () => {
  const seen = new Set<string>(), root = path.resolve('.'), starts = [path.resolve(JSON.parse(fs.readFileSync('package.json', 'utf8')).main)];
  const go = (f: string) => {
    if (seen.has(f)) return;
    seen.add(f);
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/(?:from|import|require\()\s*['"](\.[^'"]+)['"]/g)) {
      const to = path.resolve(path.dirname(f), m[1]), file = [to, ...['.ts', '.tsx', '.js', '.native.ts', '.ios.ts', '/index.ts', '/index.tsx'].map((x) => to + x)].find((x) => fs.existsSync(x) && fs.statSync(x).isFile());
      assert.ok(file, `${path.relative(root, f)} asks for ${m[1]}, which is not there`);
      assert.ok(!path.relative(root, file).startsWith('..') && !/mockup|pretend/i.test(path.relative(root, file)), `${path.relative(root, f)} leads to ${path.relative(root, file)}`);
      if (/\.(ts|tsx|js)$/.test(file)) go(file);
    }
  };
  starts.forEach(go);
  assert.ok(seen.size > 10, `${seen.size} files read`);
});

test('the points in her light: one for each string, the weightiest first; what rests, is done or lies open is not drawn', () => {
  const thing = (id: string, stands: Thing['stands'], string: Five): Thing => ({ id, stands, string, tint: string, lives: null, line: '', title: '', kind: 'plain', body: { text: '' }, came: { how: 'said', when: '', words: '' } });
  const day = [thing('a', 'waiting', 1), thing('b', 'yes', 2), thing('c', 'ready', 1), thing('d', 'now', 3), thing('e', 'now', 4), thing('f', 'done', 5), thing('g', 'resting', 5), thing('h', 'failed', 5)];
  assert.deepEqual(pointsOf(day, false, null).map((p) => `${p.id} ${p.kind} ${p.string}`), ['b yes 2', 'c ready 1', 'd now 3'], 'one on each string, and she does one thing at a time');
  assert.deepEqual(pointsOf(day, false, 'b').map((p) => p.id), ['c', 'd'], 'what is open has left her light');
  assert.deepEqual(pointsOf(day, true, null).map((p) => p.id), ['news', 'b', 'd'], 'what she has to tell stands on the first string');
  assert.deepEqual(pointsOf([{ ...thing('i', 'ready', 1), string: undefined }], false, null), [], 'and what she made herself has no point');
  assert.deepEqual(pointsOf([], false, null), []);
});

// A browser moves any view that names a transition; an iPhone moves only Reanimated's own. So a style that moves stands on an Animated part, or
// on the phone it would jump
test('what moves by a transition or an animation is an Animated part everywhere in the glass', () => {
  const MOVES = /\b(?:transitionProperty|animationName)\b|\b(?:appear|vanish|rise|word|turns|spins|comes|leaves)\(/, plain: string[] = [];
  let seen = 0;
  for (const name of fs.readdirSync('src/glass', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.tsx'))) {
    const file = ts.createSourceFile(name, fs.readFileSync(path.join('src/glass', name), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX), named = new Set<string>();
    const holds = (n: ts.Node): boolean => ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n) || n.getChildren(file).some(holds);
    const walk = (n: ts.Node, on: (n: ts.Node) => void) => { on(n); n.forEachChild((c) => walk(c, on)); };
    walk(file, (n) => { if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer && MOVES.test(n.initializer.getText(file)) && !holds(n.initializer)) named.add(n.name.text); });
    walk(file, (n) => {
      if (!ts.isJsxOpeningElement(n) && !ts.isJsxSelfClosingElement(n)) return;
      const style = n.attributes.properties.find((a) => ts.isJsxAttribute(a) && a.name.getText(file) === 'style')?.getText(file) ?? '', tag = n.tagName.getText(file);
      if (!MOVES.test(style) && ![...named].some((v) => new RegExp(`\\b${v}\\b`).test(style))) return;
      seen += 1;
      if (!tag.startsWith('Animated.')) plain.push(`${name}:${file.getLineAndCharacterOfPosition(n.getStart(file)).line + 1} <${tag}>`);
    });
  }
  assert.ok(seen > 8, 'the test sees the parts that move');
  assert.deepEqual(plain, []);
});

test("the page's own colour at a height: the fill's, layer over layer, and the plain page where a look has none", () => {
  const near = (a: string, b: string, by = 2) => [1, 3, 5].every((i) => Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)) <= by);
  assert.equal(groundAt(null, '#0b0b0d', 0.4), '#0b0b0d');
  const hour = DRESS.bluehour!.fill.dark;
  for (const [y, c] of [[0, '#111a40'], [0.3, '#0b1130'], [0.15, '#0e1638'], [1, '#05060d']] as const) assert.ok(near(groundAt(hour, '#070a17', y), c), `${y}: ${groundAt(hour, '#070a17', y)}`);
  const night = DRESS.nightblue!.fill.dark;
  assert.ok(near(groundAt(night, '#06070a', 0.6), '#06070a', 0), 'the glow ends');
  assert.ok(near(groundAt(night, '#06070a', 0), '#09111a', 1), groundAt(night, '#06070a', 0));                             // 9 % of the blue, of which 72 % is left at the upper edge
  assert.ok(near(groundAt(DRESS.bloom!.fill.light, '#ffffff', 1), '#ffe9ea'));
});

test('every word can be read: each colour that a hand or a screen writes in, and the two shares of ink that words stand in, hold 4.5 to 1 on every ground in the sixteen looks, at every height of the page', () => {
  const shine = (c: string) => { const [r, g, b] = (c[0] === '#' ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : c.match(/[\d.]+/g)!.map(Number)).map((v) => (v <= 0.04045 * 255 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05; };
  const ratio = (word: string, ground: string) => { const [a, b] = [shine(over(word, ground)), shine(ground)]; return Math.max(a, b) / Math.min(a, b); };
  assert.ok(Math.abs(ratio('#777777', '#ffffff') - 4.48) < 0.01 && Math.abs(ratio('#000000', '#ffffff') - 21) < 1e-9, 'the sum is the one of WCAG 2');
  const screens = fs.readdirSync('src/glass', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.tsx')).flatMap((f) => [...fs.readFileSync(path.join('src/glass', f), 'utf8').matchAll(/\bcolour=(?:"\w+"|\{[^}]*\})/g)].flatMap(([m]) => [...m.matchAll(/["'](\w+)["']/g)].map((x) => x[1])));
  const named = [...new Set([...Object.values(HANDS).map((h) => h.colour), ...screens])].filter((c) => c in THEMES.nightblue.color.dark) as (keyof Colors)[], only: Partial<Record<keyof Colors, keyof Colors>> = { onSignal: 'signal', onAccent: 'accent', page: 'ink' };   // these three stand on one ground each
  for (const c of ['ink', 'sub', 'accentInk', 'onSignal'] as const) assert.ok(named.includes(c), `${c} is found`);
  for (const id of THEME_IDS) for (const mode of ['dark', 'light'] as const) {
    const c = THEMES[id].color[mode], d = DRESS[id], grounds = [...Array.from({ length: 41 }, (_, i) => groundAt(d.fill[mode], c.page, i / 40)), ...[c.raised, c.surface, c.soft].map((x) => over(x, c.page))];
    const holds = (what: string, word: string, on: readonly string[]) => { const low = Math.min(...on.map((g) => ratio(word, g))); assert.ok(low >= 4.5, `${id} ${mode}: ${what} ${low.toFixed(2)}`); };
    for (const k of [...named, 'onAccent', 'page', 'okInk', 'badInk', 'signalInk'] as const) holds(k, c[k], only[k] ? [over(c[only[k]!], c.page)] : grounds);
    holds('the newest word while she speaks', d.live[mode], grounds);
    holds('her last words while she listens again', thin(c.ink, page.reads[mode]), grounds);
    holds('a name on the bar', thin(c.ink, bar.restInkAlpha[mode]), [over(c.raised, c.page)]);
  }
});

test('her seat in the bar: in an open talk the four names come for one touch, and the next one on it leads Home or back to the talk; the pen stands there only while no talk is open', () => {
  const does = (open: boolean, names: boolean, at: 'home' | 'make') => seatDoes(open, names, at, null);
  assert.deepEqual([does(true, false, 'home'), does(true, false, 'make')], ['names', 'names']);
  // before: on Home it opened the writing line, and End was gone with the four names wherever he went from there
  assert.deepEqual([does(true, true, 'home'), does(true, true, 'make')], ['talk', 'home']);
  assert.deepEqual([does(false, false, 'home'), does(false, false, 'make')], ['write', 'home']);
});

test('an open talk shows itself and its End on every page: over her own pages the bar stays, she sits in it, and a touch on her there is his turn, whatever the four names did before', () => {
  // before: the bar stepped aside for these pages also in a talk, and she heard him for minutes under a page that did not say so
  const all: readonly Over[] = [null, 'earlier', 'holds', 'names', 'answer', 'about', 'door', 'about-door', 'stand', { thing: 'harbor' }];
  assert.deepEqual(all.filter((o) => carried(o, true)), ['answer', 'about', 'door', 'about-door', { thing: 'harbor' }], 'and for a thing that is open: until Jan 2 she heard him over it with no End in sight');
  assert.deepEqual(all.filter((o) => carried(o, false)), [], 'without a talk the bar is not there, and her small light over the page is the way back');
  for (const over of ['answer', 'about', { thing: 'harbor' }] as const) for (const at of ['home', 'make'] as const) for (const names of [false, true]) assert.equal(seatDoes(true, names, at, over), 'turn');
  assert.equal(seatDoes(false, false, 'make', 'answer'), 'home', 'nobody can touch it there: it stands below the edge');
});

test('a pull past the edge of a list counts only where the list stood at that edge when the finger came', () => {
  const far = 400, least = page.pull;
  assert.equal(edgeOf(0, far, least + 1, least), 'start', 'from its top he pulls it down');
  assert.equal(edgeOf(0, far, least, least), null, 'a shorter way is none');
  assert.equal(edgeOf(300, far, 90, least), null, 'he draws a long page back to its top in one stroke, and further: he stays on it');
  assert.equal(edgeOf(far, far, -least - 1, least), 'end', 'from its end he pushes it up');
  assert.equal(edgeOf(300, far, -90, least), null);
  assert.deepEqual([edgeOf(0, 0, 90, least), edgeOf(0, 0, -90, least)], ['start', 'end'], 'a page that needs no scrolling stands at both');
});
