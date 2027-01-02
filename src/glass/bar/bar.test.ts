// The bar on two threads, as an iPhone runs it (stage.ts): whatever happens under a finger, the drop comes to rest where he is, whole, with no neck to her seat, and only
// there the loop sleeps.
//   node --test src/glass/bar/bar.test.ts
/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import { bar } from '../../look/measures.ts';
import type { PlaceId, Where } from '../../look/places.ts';
import { slotCentres } from './geometry.ts';
import { finger, stage } from './stage.ts';

const LEAD = bar.bubble[0], SLOT = { think: 0, see: 1, make: 3, teach: 4 } as const, at = (w: PlaceId, width = 393) => +slotCentres(width - 2 * bar.sideInset, 5)[SLOT[w]]!.toFixed(1);
// the glass around the bar, as Glass.tsx answers its touches. opens: whether a place that he chooses opens
function glass(width = 393, opens = true) {
  const s = { at: 'home' as Where, open: false, names: false, writing: false }, v = () => ({ value: 0 }), none = () => {}, out = { seatX: v(), seatScale: v(), wet: v(), covered: v() };
  const go = (to: Where) => { s.names = false; if (opens) s.at = to; s.writing = false; later(); };
  let late = false; const later = () => { late = true; };
  const b = stage(() => ({ width, safe: 34, look: { foot: '#000000' }, at: s.at, talk: s.open && !s.writing && !s.names ? { ear: 'open' } : null, ends: s.open && (s.names || s.writing), field: s.writing ? { lines: 1, node: null } : null, seat: 'write', called: '', ...out,
    onPlace: go, onHome: () => go('home'), onSeat: () => { if (s.open && !s.names) s.names = true; else if (s.at !== 'home') go('home'); else if (s.open) s.names = false; else s.writing = true; later(); }, onHold: none, onPen: none, onEnd: () => { s.open = false; s.names = false; later(); } }));
  const shows = () => { if (late) { late = false; b.draw(); } };
  return { ...b, s, set: (x: Partial<typeof s>) => { Object.assign(s, x); b.draw(); },
    async touch(id: string, ms = 60) { const h = b.press(id); h.onResponderGrant(finger()); b.runs(ms); await b.wait(ms); h.onResponderRelease(finger()); shows(); b.takes(); await b.wait(150); } };
}

test('a quick touch on a name in an open talk: the talk\'s signs are back before the press has ended, and after the talk the drop rests whole beside her seat, not tied to it', async () => {
  const g = glass();                                                       // before: React Native told no end of that press, the drop stayed swollen for good, and at his phone's width a neck stood between the name and her seat
  g.set({ open: true }); g.rest();
  await g.touch('bar-seat');
  assert.ok(g.there('bar-see'), 'the four names are back');
  await g.touch('bar-see');
  assert.equal(g.s.at, 'see'); assert.ok(!g.there('bar-see') && g.there('bar-end'), 'and the talk\'s signs after that one touch');
  assert.deepEqual(g.rest(), { wide: LEAD, neck: false, x: at('see'), seat: 1, sleeps: true });
  await g.touch('bar-end');
  assert.deepEqual(g.rest(), { wide: LEAD, neck: false, x: at('see'), seat: 1, sleeps: true });
});

test('her End is there in every shape of the bar while a talk is open', async () => {
  const g = glass();
  g.set({ open: true }); assert.ok(g.there('bar-end'));
  await g.touch('bar-seat'); assert.ok(g.there('bar-think') && g.there('bar-end'), 'also over the four names');
  await g.touch('bar-end'); assert.equal(g.s.open, false); assert.ok(!g.there('bar-end'));
  g.set({ open: true, writing: true }); assert.ok(g.there('bar-end'), 'and over his line: she may speak on while he writes');
  await g.touch('bar-end'); assert.deepEqual([g.s.open, g.s.writing], [false, true], 'his line stays');
});

test('a drag that begins in the moment in which a talk opens leaves no sign of that talk dead', async () => {
  const g = glass(), h = g.press('bar-seat');
  h.onResponderGrant(finger()); g.set({ open: true });                     // he held her seat; the thread that draws hears a moment later that there is nothing to drag any more
  g.pan('onStart', { x: at('see') }); g.takes(); h.onResponderTerminate(finger()); g.pan('onFinalize'); g.rest();
  await g.touch('bar-end');
  assert.equal(g.s.open, false);
});

test('his touch on the pen opens his line and takes her seat away under the finger: the seat is whole again when the line closes', async () => {
  const g = glass();
  await g.touch('bar-seat'); assert.equal(g.s.writing, true);
  g.runs(300); g.set({ writing: false });
  assert.equal(g.rest().seat, 1);
});

test('the Action button opens a talk while his finger lies on a name, or drags the drop: it goes back to where he is', async () => {
  const g = glass(); g.set({ at: 'teach' }); g.rest();
  g.press('bar-make').onResponderGrant(finger()); g.runs(120); g.set({ open: true });
  assert.deepEqual(g.rest(), { wide: LEAD, neck: false, x: at('teach'), seat: 1, sleeps: true });
  g.set({ open: false });
  g.pan('onStart', { x: at('see') }); g.runs(200); g.set({ open: true }); g.pan('onFinalize');
  assert.deepEqual(g.rest(), { wide: LEAD, neck: false, x: at('teach'), seat: 1, sleeps: true });
});

test('a late drawing thread: the drop leaves her seat once', async () => {
  const g = glass(), way: number[] = [], h = g.press('bar-teach');
  h.onResponderGrant(finger());                                            // what the touch wrote still waits there when the page has changed already
  g.set({ at: 'teach' }); h.onResponderTerminate(finger());
  g.runs(900, () => way.push(g.now('x0')));
  assert.ok(way.every((x, k) => !k || x >= way[k - 1]! - 0.5), 'it never jumps back');
  const again = glass(), steps: number[] = [], p = again.press('bar-teach');
  p.onResponderGrant(finger()); again.runs(100, () => steps.push(again.now('x0')));
  p.onResponderTerminate(finger()); again.set({ at: 'teach' });
  again.runs(900, () => steps.push(again.now('x0')));
  assert.ok(steps.every((x, k) => !k || x >= steps[k - 1]! - 0.5), 'nor when the place opens while it is on its way');
});

test('a drag that begins while a press still waits in line has the drop, and its end chooses', async () => {
  const g = glass(); g.set({ at: 'think' }); g.rest();
  g.press('bar-think').onResponderGrant(finger());
  g.pan('onBegin'); g.pan('onStart', { x: at('see') });                    // the drawing thread hears of the drag first
  g.takes(); g.press('bar-think').onResponderTerminate(finger());
  g.runs(50); g.pan('onUpdate', { x: at('make') }); g.runs(200); g.pan('onEnd', {}, true); g.takes(); g.draw();
  assert.equal(g.s.at, 'make');
  assert.deepEqual(g.rest(), { wide: LEAD, neck: false, x: at('make'), seat: 1, sleeps: true });
});

test('a place that does not open gives the drop back, and so does a press or a drag whose end is never told; the loop sleeps only then', async () => {
  const g = glass(393, false); g.set({ at: 'think' }); g.rest();
  await g.touch('bar-make');
  assert.deepEqual(g.rest(), { wide: LEAD, neck: false, x: at('think'), seat: 1, sleeps: true });
  g.press('bar-see').onResponderGrant(finger()); g.takes();
  assert.deepEqual(g.rest(), { wide: LEAD, neck: false, x: at('think'), seat: 1, sleeps: true });
  g.pan('onStart', { x: at('see') }); g.takes();
  assert.deepEqual(g.rest(), { wide: LEAD, neck: false, x: at('think'), seat: 1, sleeps: true });
  g.press('bar-seat').onResponderGrant(finger()); g.takes();
  assert.deepEqual(g.rest(), { wide: LEAD, neck: false, x: at('think'), seat: 1, sleeps: true });
});

test('a place that opens by itself while the drop runs Home: there it is whole, however far it had come', () => {
  for (let ms = 50; ms <= 1500; ms += 50) {
    const g = glass(); g.set({ at: 'see' }); g.rest(); g.set({ at: 'home' }); g.runs(ms); g.set({ at: 'make' });
    assert.deepEqual(g.rest(), { wide: LEAD, neck: false, x: at('make'), seat: 1, sleeps: true }, `${ms} ms`);
  }
});

test('at rest no neck ties the drop to her seat, at the width of any iPhone and from wherever it came', () => {
  for (const width of [320, 360, 375, 386, 390, 393, 402, 414, 420, 430, 440]) {
    const g = glass(width);
    for (const to of ['see', 'teach', 'make', 'think', 'make', 'see', 'home', 'make', 'home', 'see', 'think', 'see', 'teach', 'make'] as const) {
      g.set({ at: to });
      const r = g.rest();
      assert.ok(!r.neck && r.sleeps && (to === 'home' || (r.wide === LEAD && r.x === at(to, width))), `${width}, ${to}: ${JSON.stringify(r)}`);
    }
  }
});

// The rule behind all of it. A value that the loop owns is asked only where the loop runs: in a worklet, in a style, in a gesture. The app's thread gives orders
test('the app\'s thread reads none of the numbers of the loop', () => {
  const file = ts.createSourceFile('Bar.tsx', fs.readFileSync('src/glass/bar/Bar.tsx', 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX), bad: string[] = [];
  const DRAWS = /^(?:useAnimatedStyle|useDerivedValue|useAnimatedReaction|onBegin|onStart|onUpdate|onEnd|onFinalize)$/, name = (e: ts.Expression) => (ts.isPropertyAccessExpression(e) ? e.name.text : ts.isIdentifier(e) ? e.text : '');
  const worklet = (f: ts.Node): boolean => (ts.isArrowFunction(f) || ts.isFunctionExpression(f)) && ((ts.isBlock(f.body) && f.body.statements.some((s) => ts.isExpressionStatement(s) && ts.isStringLiteral(s.expression) && s.expression.text === 'worklet')) || (ts.isCallExpression(f.parent) && DRAWS.test(name(f.parent.expression))));
  const look = (n: ts.Node, draws: boolean) => {
    const here = draws || worklet(n);
    if (!here && ts.isPropertyAccessExpression(n) && n.name.text === 'value' && !(ts.isBinaryExpression(n.parent) && n.parent.operatorToken.kind === ts.SyntaxKind.EqualsToken && n.parent.left === n)) bad.push(`line ${file.getLineAndCharacterOfPosition(n.getStart()).line + 1}: ${n.parent.getText().slice(0, 80)}`);
    n.forEachChild((c) => look(c, here));
  };
  look(file, false);
  assert.deepEqual(bad, []);
});
