// What the glass draws with is what an iPhone can draw. A browser reads more CSS than React Native does, and what React Native cannot read it
// leaves out without a word: a soft light would be nothing on his phone. So every gradient goes through React Native's own reader here.
//   node --test src/glass/drawn.test.ts
/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import ts from 'typescript';
import { BODIES } from '../look/bodies.ts';
import { DRESS } from '../look/dress.ts';
import { cssOf, softDisc } from './light/paint.ts';

const require = createRequire(import.meta.url);
type Read = { type: string; colorStops: { color: unknown; position: unknown }[] }[];
// the file React Native itself runs on the phone (it is written in Flow: its own Babel preset takes the types out)
function reader<T>(name: string): (css: string) => T {
  const file = require.resolve(`react-native/Libraries/StyleSheet/${name}.js`);
  const { code } = require('@babel/core').transformFileSync(file, { presets: [require.resolve('@react-native/babel-preset')], babelrc: false, configFile: false, compact: true });
  const colour = require('@react-native/normalize-colors') as (c: string) => number | null, made = { exports: {} as { default: (css: string) => T } };
  new Function('require', 'module', 'exports', code)((id: string) => (/processColor$/.test(id) ? { __esModule: true, default: colour } : require(id.startsWith('.') ? path.join(path.dirname(file), id) : id)), made, made.exports);
  return made.exports.default;
}
const read = reader<Read>('processBackgroundImage'), shadow = reader<{ blurRadius?: number; color?: unknown }[]>('processBoxShadow');
const layers = (css: string) => css.split(/-gradient\(/).length - 1;
function draws(css: string, where: string) {
  const got = read(css);
  assert.equal(got.length, layers(css), `${where}: the phone reads all of it: ${css.slice(0, 120)}`);
  for (const g of got) assert.ok(g.colorStops.length >= 2 && g.colorStops.every((s) => s.color !== null && s.color !== undefined), `${where}: every colour is one: ${css.slice(0, 120)}`);
}

test('the reader is the real one: it takes a gradient apart, and gives nothing for what it does not know', () => {
  assert.equal(read('linear-gradient(to bottom, #000000, #ffffff)').length, 1);
  assert.equal(read('conic-gradient(#000000, #ffffff)').length, 0);
});

test('the pages of all looks and every part of her light are drawn on the phone', () => {
  let n = 0;
  for (const [id, d] of Object.entries(DRESS)) for (const mode of ['dark', 'light'] as const) if (d.fill[mode]) { draws(d.fill[mode]!, `${id} ${mode}: the page`); n += 1; }
  const walk = (x: unknown, where: string) => {
    if (typeof x !== 'object' || x === null) return;
    const o = x as Record<string, unknown>;
    if (Array.isArray(o.stops)) { draws(cssOf(o as never), where); n += 1; return; }
    if (typeof o.soft === 'number' && typeof o.across === 'number' && o.paint) for (const p of Object.values(o.paint)) if (typeof p === 'string') { draws(softDisc(o.across, o.soft || 1, p).css, `${where}: soft`); n += 1; }
    for (const [k, v] of Object.entries(o)) walk(v, `${where}.${k}`);
  };
  walk(BODIES, 'her light');
  assert.ok(n > 60, `${n} gradients`);
});

test('and so are the shadows of the bar and the sheets', () => {
  for (const [id, d] of Object.entries(DRESS)) for (const css of Object.values(d.shadow)) if (css) assert.equal(shadow(css).filter((s) => typeof s.color === 'number').length, css.split('rgba(').length - 1, `${id}: ${css}`);
});

test('and so is every gradient that a screen writes itself', () => {
  let n = 0;
  for (const name of fs.readdirSync('src/glass', { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f) && !f.endsWith('.test.ts'))) {
    const file = ts.createSourceFile(name, fs.readFileSync(path.join('src/glass', name), 'utf8'), ts.ScriptTarget.Latest, true, name.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const look = (node: ts.Node) => {
      if (ts.isTemplateExpression(node) && /-gradient\(/.test(node.head.text) && !name.endsWith('paint.ts')) {
        let css = node.head.text;                                         // a hole before a unit is a number, one after `to` a side, any other a colour
        for (const s of node.templateSpans) css += (/^(?:px|%|deg)/.test(s.literal.text) ? '12' : /\bto $/.test(css) ? 'top' : 'rgba(1,2,3,0.5)') + s.literal.text;
        draws(css, name); n += 1;
      }
      node.forEachChild(look);
    };
    look(file);
  }
  assert.ok(n >= 3, `${n} found`);
});
