// His 8 themes (themes.ts): every theme fills every token in both modes, each colour is one that React Native draws, and (when
// the looks' folder is given) every value equals the look's own tokens.json.
//   node --test src/look/themes.test.ts                        (the compare with the looks is skipped with a plain line)
//   LOOKS_DIR=<the looks' folder> node --test src/look/themes.test.ts
/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { COLOR_KEYS, FIRST_THEME, THEMES, THEME_IDS, colorsOf } from './themes.ts';

// React Native's own parser of a colour (a package that react-native brings; it has no types): a number, or null when it cannot draw it
const normalizeColor = createRequire(import.meta.url)('@react-native/normalize-colors') as (c: string) => number | null;
const MODES = ['light', 'dark'] as const;

test('his 8 themes in his order, Night Blue first', () => {
  assert.deepEqual(THEME_IDS, ['nightblue', 'clean', 'peach', 'bluehour', 'zinc', 'orbit', 'bloom', 'dusk']);
  assert.deepEqual(Object.keys(THEMES), [...THEME_IDS]);
  assert.equal(FIRST_THEME, 'nightblue');
});

test('every theme fills every token in both modes, and the phone can draw each colour', () => {
  for (const id of THEME_IDS) {
    const t = THEMES[id];
    assert.ok(t.name && (t.home === 'light' || t.home === 'dark'), `${id}: name and home`);
    for (const mode of MODES) {
      assert.deepEqual(Object.keys(t.color[mode]).sort(), [...COLOR_KEYS].sort(), `${id} ${mode}: the colour keys`);
      for (const k of COLOR_KEYS) assert.equal(typeof normalizeColor(t.color[mode][k]), 'number', `${id} ${mode} ${k}: ${t.color[mode][k]}`);
    }
    for (const k of ['bar', 'sheet', 'notif', 'card'] as const) assert.ok(Number.isFinite(t.blur[k]) && t.blur[k] >= 0, `${id} blur ${k}`);
    for (const k of ['quick', 'move', 'enter', 'rewind'] as const) {
      const m = t.motion[k];
      assert.ok(m.type === 'timing' ? m.duration > 0 && m.bezier.length === 4 : m.mass > 0 && m.stiffness > 0 && m.damping > 0, `${id} motion ${k}`);
    }
    assert.ok(t.motion.press.value > 0 && t.motion.press.value < 1, `${id} motion press`);
  }
});

test('the colours follow the phone: light and dark as it says, the theme\'s home when it names neither', () => {
  assert.equal(colorsOf('nightblue', 'light'), THEMES.nightblue.color.light);
  assert.equal(colorsOf('nightblue', 'dark'), THEMES.nightblue.color.dark);
  assert.equal(colorsOf('nightblue', null), THEMES.nightblue.color.dark);
  assert.equal(colorsOf('clean', undefined), THEMES.clean.color.light);
  assert.equal(colorsOf('clean', 'unspecified'), THEMES.clean.color.light);
});

const LOOKS = process.env.LOOKS_DIR;
test('every value equals the look\'s own tokens.json', { skip: LOOKS ? false : 'LOOKS_DIR not given (the looks are not in this tree)' }, () => {
  for (const id of THEME_IDS) {
    const look = JSON.parse(fs.readFileSync(path.join(LOOKS as string, id, 'tokens.json'), 'utf8'));
    const t = THEMES[id];
    assert.equal(look.id, id);
    assert.equal(t.name, look.name, `${id} name`);
    assert.equal(t.home, look.home, `${id} home`);
    for (const mode of MODES) for (const k of COLOR_KEYS) assert.equal(t.color[mode][k], look.color[mode][k], `${id} ${mode} ${k}`);
    assert.deepEqual(t.blur, look.blur, `${id} blur`);
    for (const k of ['quick', 'move', 'enter', 'rewind', 'press'] as const) assert.deepEqual(t.motion[k], look.motion[k], `${id} motion ${k}`);
  }
});
