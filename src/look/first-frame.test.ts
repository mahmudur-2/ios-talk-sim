// The start with no flash (plugins/with-first-frame.js, App.tsx): the app is dark whatever the phone's mode; both colours of the
// first frame equal the first theme's dark page; and Expo's own mod engine, run with the plugin on Expo's iOS template (expo/template.tgz,
// in a temp folder), gives the launch screen, the colour set and React's root view that colour, once also when run twice.
// What only the phone can show (no flash seen on a real start, in light and in dark) is not proved here.
//   node --test src/look/first-frame.test.ts
/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { FIRST_THEME, THEMES } from './themes.ts';

const require = createRequire(import.meta.url);
const app = JSON.parse(fs.readFileSync('app.json', 'utf8')).expo;
const entry = app.plugins.find((p: unknown) => Array.isArray(p) && p[0] === './plugins/with-first-frame.js');

test('the app is dark whatever the phone\'s mode, and the first frame has the first theme\'s dark page colour in each', () => {
  assert.equal(app.userInterfaceStyle, 'dark');
  assert.deepEqual(entry?.[1], { light: THEMES[FIRST_THEME].color.dark.page, dark: THEMES[FIRST_THEME].color.dark.page });
});

test('the plugin refuses a colour that is not #rrggbb', () => {
  const plugin = require('../../plugins/with-first-frame.js');
  assert.throws(() => plugin({ name: 'x', slug: 'x' }, { light: 'rgba(0,0,0,.5)', dark: '#000000' }), /#rrggbb/);
  assert.throws(() => plugin({ name: 'x', slug: 'x' }), /#rrggbb/);
});

test('on Expo\'s iOS template: the launch screen, a colour set (light and dark) and React\'s root view get the colour, once', async (t) => {
  const { compileModsAsync, withPlugins } = require('expo/config-plugins');
  const plugin = require('../../plugins/with-first-frame.js');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'first-frame-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  execFileSync('tar', ['-xzf', '-', 'package/ios'], { cwd: root, input: fs.readFileSync('node_modules/expo/template.tgz') });   // on stdin: a path with "C:" is a remote host to GNU tar
  const project = path.join(root, 'package');
  const run = () => compileModsAsync(withPlugins({ name: 'x', slug: 'x', _internal: { projectRoot: project } }, [[plugin, entry[1]]]),
    { projectRoot: project, platforms: ['ios'], assertMissingModProviders: false });
  await run();
  await run();
  const src = path.join(project, 'ios', 'HelloWorld'), read = (f: string) => fs.readFileSync(path.join(src, f), 'utf8');
  const set = JSON.parse(read('Images.xcassets/FirstFrame.colorset/Contents.json'));
  const rgb = (c: { components: Record<string, string> }) => '#' + ['red', 'green', 'blue'].map((k) => Math.round(Number(c.components[k]) * 255).toString(16).padStart(2, '0')).join('');
  assert.equal(set.colors.length, 2);
  assert.equal(rgb(set.colors[0].color), entry[1].light);
  assert.deepEqual(set.colors[1].appearances, [{ appearance: 'luminosity', value: 'dark' }]);
  assert.equal(rgb(set.colors[1].color), entry[1].dark);
  const board = read('SplashScreen.storyboard'), swift = read('AppDelegate.swift');
  assert.equal(board.split('<color key="backgroundColor" name="FirstFrame"/>').length, 2, 'the launch screen\'s background, once');
  assert.ok(!board.includes('<color key="backgroundColor" systemColor="systemBackgroundColor"/>'));
  assert.equal(board.split('<namedColor name="FirstFrame">').length, 2);
  assert.equal(swift.split('rootView.backgroundColor = UIColor(named: "FirstFrame")').length, 2, 'React\'s root view, once');
  assert.match(swift, /class ReactNativeDelegate: ExpoReactNativeFactoryDelegate \{[\s\S]*override func customize\(_ rootView: UIView\) \{\n {4}super\.customize\(rootView\)/);
  assert.ok(swift.includes('UserDefaults.standard.string(forKey: "phone-theme-light")'), 'reads stored theme light colour before first JS frame');
  assert.ok(swift.includes('UserDefaults.standard.string(forKey: "phone-theme-dark")'), 'reads stored theme dark colour before first JS frame');
  assert.ok(swift.includes('UserDefaults.standard.string(forKey: "phone-theme-home")'), 'reads stored theme home mode for .unspecified trait');
  assert.ok(swift.includes('case .light:'), 'handles .light, .dark, and .unspecified traits matching JS resolveMode');
});
