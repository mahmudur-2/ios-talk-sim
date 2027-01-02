// Theme switcher, synchronous no-flash theme store, motion/glass/voice-light tokens, reduce-motion respect,
// Expo autolinking for modules/look, and zero-invented-colours audit (slice 2, goal 3).
//   node --test src/look/look.test.ts
/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { glassSpec, motionConfig, pressTransform, voiceLightSpec } from './motion.ts';
import { isThemeId, makeThemeStore, parseLook } from './store.ts';
import type { TextBacking, ThemeBacking } from './store.ts';
import { FIRST_THEME, THEMES, THEME_IDS, colorsOf } from './themes.ts';

test('all 8 themes keep exact order and names', () => {
  assert.deepEqual(THEME_IDS, ['nightblue', 'clean', 'peach', 'bluehour', 'zinc', 'orbit', 'bloom', 'dusk']);
  assert.deepEqual(
    THEME_IDS.map((id) => THEMES[id].name),
    ['Night Blue', 'Clean Blue', 'Night Peach', 'Blue Hour', 'Zinc', 'Orbit', 'Soft Bloom', 'Lavender Dusk'],
  );
});

test('synchronous theme store reads/saves before first render, passes the page colour of the chosen mode to native backing, and falls back safely', () => {
  const saved: { id: string; lightHex: string; darkHex: string; home?: string }[] = [];
  let nativeId: string | null = null;
  let fileText: string | null = null;

  const primary: ThemeBacking = {
    getTheme: () => nativeId,
    setTheme: (id, lightHex, darkHex, home?: string) => {
      nativeId = id;
      saved.push({ id, lightHex, darkHex, home });
    },
  };
  const secondary: TextBacking = {
    readSync: () => fileText,
    writeSync: (v) => { fileText = v; },
  };

  const store = makeThemeStore(primary, secondary);
  assert.deepEqual(store.read(), { id: 'nightblue', mode: 'dark' }, 'defaults to Night Blue, dark, when unset');

  for (const id of THEME_IDS) for (const mode of ['dark', 'light'] as const) {
    store.save({ id, mode });
    assert.deepEqual(store.read(), { id, mode });
    const page = THEMES[id].color[mode].page;
    assert.deepEqual(saved.at(-1), { id: mode === 'light' ? `${id}:light` : id, lightHex: page, darkHex: page, home: mode });
  }

  // Corrupt or unknown values fall back safely
  nativeId = 'not-a-theme';
  fileText = 'dusk';
  assert.deepEqual(store.read(), { id: 'dusk', mode: 'dark' }, 'falls back to secondary when primary holds unknown value');
  fileText = 'also-bad';
  assert.deepEqual(store.read(), { id: FIRST_THEME, mode: 'dark' }, 'falls back to FIRST_THEME when both are invalid');

  // Native error falls back to secondary
  const throwingPrimary: ThemeBacking = {
    getTheme: () => { throw new Error('unavailable'); },
    setTheme: () => { throw new Error('unavailable'); },
  };
  const fallbackStore = makeThemeStore(throwingPrimary, secondary);
  fallbackStore.save({ id: 'bloom', mode: 'light' });
  assert.deepEqual(fallbackStore.read(), { id: 'bloom', mode: 'light' });
  assert.equal(isThemeId('bloom'), true);
  assert.equal(isThemeId('unknown'), false);
});

test('dark until he chooses light: an id kept by an older build is dark, and the screen does not ask for the phone\'s mode', () => {
  for (const id of THEME_IDS) assert.deepEqual(parseLook(id), { id, mode: 'dark' });
  assert.deepEqual(parseLook('clean:light'), { id: 'clean', mode: 'light' });
  for (const bad of ['', 'clean:', 'clean:dim', 'clean:light:x', null]) assert.equal(parseLook(bad), null);
  assert.doesNotMatch(fs.readFileSync('App.tsx', 'utf8'), /useColorScheme/);
});

test('motion tokens honour reduce-motion across all 8 themes (instant timings, no scale press, static voice light)', () => {
  const states = ['idle', 'listening', 'thinking', 'speaking'] as const;
  for (const id of THEME_IDS) {
    const theme = THEMES[id];
    for (const key of ['quick', 'move', 'enter', 'rewind'] as const) {
      const normal = motionConfig(theme.motion[key], false);
      const reduced = motionConfig(theme.motion[key], true);
      assert.equal(normal.kind, theme.motion[key].type, `${id}.${key} normal`);
      assert.deepEqual(reduced, { kind: 'instant', duration: 0 }, `${id}.${key} reduced`);
    }

    const normalPressed = pressTransform(theme.motion.press, true, false);
    const reducedPressed = pressTransform(theme.motion.press, true, true);
    if (theme.motion.press.kind === 'scale') {
      assert.equal(normalPressed.scale, theme.motion.press.value, `${id} scale press`);
      assert.equal(reducedPressed.scale, 1, `${id} no scale motion under reduce-motion`);
      assert.ok(reducedPressed.opacity < 1, `${id} calm opacity fallback under reduce-motion`);
    } else {
      assert.equal(normalPressed.scale, 1, `${id} opacity press`);
      assert.equal(normalPressed.opacity, theme.motion.press.value, `${id} opacity press value`);
      assert.equal(reducedPressed.scale, 1);
      assert.equal(reducedPressed.opacity, theme.motion.press.value);
    }
    assert.deepEqual(pressTransform(theme.motion.press, false, false), { scale: 1, opacity: 1 });

    for (const mode of ['light', 'dark'] as const) {
      const colors = colorsOf(id, mode);
      const tokenValues = new Set(Object.values(colors));
      for (const role of ['bar', 'sheet', 'notif', 'card'] as const) {
        const g = glassSpec(role, theme, colors);
        assert.equal(g.blur, theme.blur[role]);
        assert.ok(tokenValues.has(g.backgroundColor), `${id} ${mode} glass ${role} bg uses theme token`);
        assert.ok(tokenValues.has(g.borderColor), `${id} ${mode} glass ${role} border uses theme token`);
      }
      for (const st of states) {
        const normalLight = voiceLightSpec(st, colors, false);
        const reducedLight = voiceLightSpec(st, colors, true);
        for (const col of [normalLight.coreColor, normalLight.ringColor, normalLight.trackColor, normalLight.labelColor]) {
          assert.ok(tokenValues.has(col), `${id} ${mode} voiceLight ${st} uses theme token`);
        }
        assert.equal(normalLight.animate, st !== 'idle');
        assert.equal(reducedLight.animate, false, `${id} ${st} stops voice light animation under reduce-motion`);
        assert.equal(reducedLight.targetScale, 1);
        assert.equal(reducedLight.pulseScale, 1);
      }
    }
  }
});

// The rule is as it was: a colour is written in a list, never in a screen. Dec 27, 2026: two lists stand beside themes.ts, because her light
// (bodies.ts), the page's grounds (dress.ts) and her card on the lock screen (card.ts) have colours that no theme token holds. For them the rule grew: it now covers the whole
// glass, every folder of it, and there also a colour that stands inside a longer text.
const COLOUR_LISTS = ['themes.ts', 'bodies.ts', 'dress.ts', 'card.ts'];
test('no invented colours: App.tsx and all UI/look/glass source files use only the colour lists in src/look', () => {
  const files = ['App.tsx'];
  for (const dir of ['src/ui', 'src/look', 'src/glass']) {
    for (const entry of fs.readdirSync(dir, { recursive: true, encoding: 'utf8' })) {
      if (!/\.(ts|tsx)$/.test(entry)) continue;
      if ((dir === 'src/look' && COLOUR_LISTS.includes(entry)) || entry.endsWith('.test.ts')) continue;
      files.push(path.join(dir, entry));
    }
  }
  assert.ok(files.some((f) => f.endsWith(path.join('glass', 'bar', 'Bar.tsx'))), 'the glass is read too');
  const colorLiteral = /['"`]\s*(#[0-9a-f]{3,8}|rgba?\([^)]*\)|hsla?\([^)]*\)|white|black|red|blue|green|gray|grey|orange|yellow|purple|pink|cyan|magenta|transparent)\s*['"`]/i;
  const colorInside = /#[0-9a-f]{3,8}\b|\b(?:rgb|hsl)a?\(\s*[\d.]/i;
  for (const file of files) {
    const src = fs.readFileSync(file, 'utf8');
    const lines = src.split('\n');
    lines.forEach((line, i) => {
      if (line.trim().startsWith('//')) return;
      const m = colorLiteral.exec(line) ?? (file.startsWith(path.join('src', 'glass')) ? colorInside.exec(line) : null);
      assert.equal(m, null, `${file}:${i + 1} has hardcoded colour ${m?.[0]} (must use the colour lists in src/look)`);
    });
  }
});

test('modules/look config resolves PhoneLookModule through Expo autolinking', async () => {
  const require = createRequire(import.meta.url);
  const { discoverExpoModuleConfigAsync } = require('expo-modules-autolinking/build/ExpoModuleConfig.js');
  const { resolveModuleAsync } = require('expo-modules-autolinking/build/platforms/apple/apple.js');
  const modDir = path.resolve('modules/look');
  const config = await discoverExpoModuleConfigAsync(modDir);
  assert.ok(config, 'modules/look/expo-module.config.json discovered');
  const resolved = await resolveModuleAsync('look', { path: modDir, version: '', config, isLocal: true }, {});
  assert.ok(resolved, 'modules/look resolved for iOS');
  assert.deepEqual(resolved.swiftModuleNames, ['PhoneLook']);
  assert.deepEqual(resolved.modules, [{ name: null, class: 'PhoneLookModule' }]);
});
