// What iOS draws of her on the lock screen comes from the same lists as her light in the app.   node --test src/look/card.test.ts   With --write it writes plugins/card/Wears.swift anew
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { looksOf, rgba, wearsSwift } from './card.ts';
import { THEME_IDS } from './themes.ts';

const at = path.join(import.meta.dirname, '../../plugins/card/Wears.swift');
if (process.argv.includes('--write')) { fs.writeFileSync(at, wearsSwift()); console.log('written', fs.statSync(at).size); }
test('the card on the lock screen wears what her light in the app wears: its list is the one that stands in plugins/card/Wears.swift', () => {
  assert.equal(fs.readFileSync(at, 'utf8').replaceAll('\r\n', '\n'), wearsSwift(), 'made anew with: node src/look/card.test.ts --write');
});
test('every look has a body to draw, large and small, and each colour is four numbers between 0 and 1', () => {
  assert.deepEqual([rgba('#3b9cff'), rgba('rgba(255,255,255,.1)')], [[0.2314, 0.6118, 1, 1], [1, 1, 1, 0.1]]);
  for (const [id, l] of Object.entries(looksOf())) {
    assert.ok(THEME_IDS.includes(id as (typeof THEME_IDS)[number])); assert.ok((id === 'zinc' || l.page.length) && l.small.length, id);      // Zinc: in a talk the whole card is her panel of lamps
    for (const p of [...l.page, ...l.small]) { assert.ok(p.a > 0 && p.o > 0 && p.s.length, id); for (const s of p.s) assert.ok(s.length === 5 && s.every((n) => n >= 0 && n <= 1), `${id} ${JSON.stringify(s)}`); }
  }
});
