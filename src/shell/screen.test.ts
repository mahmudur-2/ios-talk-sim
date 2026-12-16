// Slice-1 UI & Maestro contract checks + cold-start talk gate tests (R332-APP-4):
// - Parses App.tsx, MotionButton.tsx, GlassSurface.tsx with TypeScript's TSX parser and verifies every
//   testID asserted by .maestro/f1..f8.yml is rendered (including unconditional composer.talk), that
//   composer.field and composer.send sit inside KeyboardAvoidingView (iOS padding) with Keyboard.dismiss()
//   on send, and that native blur backdrops stay hidden from hit-testing and accessibility.
// - Verifies makeTalkGate() queues early cold-start composer.talk taps until Keychain door load finishes.
//   node --test src/shell/screen.test.ts
/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type tsType from 'typescript';
import { makeTalkGate } from './boot.ts';

const require = createRequire(import.meta.url);
const ts = require('typescript') as typeof tsType;

type JsxOccurrence = {
  tag: string;
  testID: string;
  ancestors: string[];
  conditional: boolean;
  hasOnPress: boolean;
};

function parseTsx(filePath: string): tsType.SourceFile {
  const src = fs.readFileSync(filePath, 'utf8');
  return ts.createSourceFile(filePath, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
}

function getStringAttr(attrs: tsType.JsxAttributes, name: string): string | null {
  for (const prop of attrs.properties) {
    if (!ts.isJsxAttribute(prop) || prop.name.getText() !== name || !prop.initializer) continue;
    if (ts.isStringLiteral(prop.initializer)) return prop.initializer.text;
    if (ts.isJsxExpression(prop.initializer) && prop.initializer.expression && ts.isStringLiteral(prop.initializer.expression)) {
      return prop.initializer.expression.text;
    }
  }
  return null;
}

function hasAttr(attrs: tsType.JsxAttributes, name: string): boolean {
  return attrs.properties.some((p) => ts.isJsxAttribute(p) && p.name.getText() === name);
}

function collectTestIds(sf: tsType.SourceFile): JsxOccurrence[] {
  const found: JsxOccurrence[] = [];
  const walk = (node: tsType.Node, ancestors: string[], conditional: boolean) => {
    const nextConditional =
      conditional ||
      ts.isConditionalExpression(node) ||
      (ts.isBinaryExpression(node) &&
        (node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken ||
          node.operatorToken.kind === ts.SyntaxKind.BarBarToken));

    if (ts.isJsxElement(node)) {
      const tag = node.openingElement.tagName.getText(sf);
      const id = getStringAttr(node.openingElement.attributes, 'testID');
      if (id) {
        found.push({
          tag,
          testID: id,
          ancestors: [...ancestors],
          conditional,
          hasOnPress: hasAttr(node.openingElement.attributes, 'onPress'),
        });
      }
      const nextAncestors = [...ancestors, tag];
      node.children.forEach((child) => walk(child, nextAncestors, conditional));
      return;
    }
    if (ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText(sf);
      const id = getStringAttr(node.attributes, 'testID');
      if (id) {
        found.push({
          tag,
          testID: id,
          ancestors: [...ancestors],
          conditional,
          hasOnPress: hasAttr(node.attributes, 'onPress'),
        });
      }
      return;
    }
    ts.forEachChild(node, (child) => walk(child, ancestors, nextConditional));
  };
  walk(sf, [], false);
  return found;
}

function maestroFlowIds(): string[] {
  const dir = path.resolve('.maestro');
  const ids = new Set<string>();
  for (const entry of fs.readdirSync(dir)) {
    if (!/^f\d+\.yml$/i.test(entry)) continue;
    const text = fs.readFileSync(path.join(dir, entry), 'utf8');
    for (const m of text.matchAll(/^\s*id:\s*["']([^"']+)["']/gm)) {
      ids.add(m[1]);
    }
  }
  return [...ids].sort();
}

test('App.tsx renders every slice-1 Maestro testID including unconditional composer.talk and keeps composer above iOS keyboard', () => {
  const sf = parseTsx('App.tsx');
  const appSrc = fs.readFileSync('App.tsx', 'utf8');
  const occurrences = collectTestIds(sf);
  const byId = new Map(occurrences.map((o) => [o.testID, o]));

  const flowIds = maestroFlowIds();
  assert.ok(flowIds.includes('composer.talk'), 'Maestro flows require composer.talk');
  assert.ok(flowIds.includes('composer.field') && flowIds.includes('composer.send'), 'Maestro flows require composer.field and composer.send');
  assert.ok(flowIds.includes('voice.state') && flowIds.includes('thread.status.text'), 'Maestro flows require voice.state and thread.status.text');

  for (const id of flowIds) {
    assert.ok(byId.has(id), `App.tsx must render testID="${id}" required by .maestro flows`);
  }

  // composer.talk must be unconditionally rendered on the main screen as a pressable control
  const talkBtn = byId.get('composer.talk')!;
  assert.equal(talkBtn.conditional, false, 'composer.talk must render unconditionally on startup');
  assert.equal(talkBtn.ancestors.includes('Modal'), false, 'composer.talk must not live inside Modal');
  assert.equal(talkBtn.hasOnPress, true, 'composer.talk must wire onPress');
  assert.ok(talkBtn.tag === 'MotionButton' || talkBtn.tag === 'Pressable', `composer.talk tag ${talkBtn.tag} must be pressable`);

  // Core status & voice indicators must also render unconditionally outside Modal
  for (const id of ['thread.status.text', 'voice.state', 'voice.said', 'voice.words', 'thread.note', 'voice.end']) {
    const occ = byId.get(id)!;
    assert.equal(occ.conditional, false, `${id} must render unconditionally`);
    assert.equal(occ.ancestors.includes('Modal'), false, `${id} must render on the main screen`);
  }

  // Bottom composer controls (composer.field, composer.send) must live inside KeyboardAvoidingView so
  // the iOS software keyboard never covers composer.send (nor causes taps to hit the keyboard Dictation key).
  for (const id of ['composer.field', 'composer.send']) {
    const occ = byId.get(id)!;
    assert.equal(occ.conditional, false, `${id} must render unconditionally`);
    assert.equal(occ.ancestors.includes('KeyboardAvoidingView'), true, `${id} must be inside KeyboardAvoidingView`);
  }

  // Verify KeyboardAvoidingView uses iOS 'padding' behavior and send() dismisses the keyboard after sending
  let hasIosPaddingBehavior = false;
  const checkKav = (node: tsType.Node) => {
    if (ts.isJsxOpeningElement(node) && node.tagName.getText(sf) === 'KeyboardAvoidingView') {
      for (const prop of node.attributes.properties) {
        if (ts.isJsxAttribute(prop) && prop.name.getText(sf) === 'behavior' && prop.initializer) {
          const text = prop.initializer.getText(sf);
          if (text.includes("'padding'") || text.includes('"padding"')) hasIosPaddingBehavior = true;
        }
      }
    }
    ts.forEachChild(node, checkKav);
  };
  checkKav(sf);
  assert.equal(hasIosPaddingBehavior, true, 'KeyboardAvoidingView must configure iOS padding behavior');
  assert.match(appSrc, /Keyboard\.dismiss\(\)/, 'App.tsx must dismiss keyboard after send succeeds');
});

test('a first start on a real phone: safe area, keyboard and setup; no control that her server does not name', () => {
  const src = fs.readFileSync('App.tsx', 'utf8'), byId = new Map(collectTestIds(parseTsx('App.tsx')).map((o) => [o.testID, o]));
  for (const id of ['app.root', 'composer.send', 'composer.talk', 'thread.list']) assert.ok(byId.get(id)!.ancestors.includes('SafeAreaView'), `${id} stays clear of the island and the home bar`);
  for (const id of ['job.screenshot', 'job.voicenote', 'wayback.button', 'settings.push', 'mic.settings']) assert.equal(byId.get(id)?.conditional, true, `${id} shows only when it can do something`);
  assert.match(src, /<ScrollView testID="sheet"[^>]*automaticallyAdjustKeyboardInsets/, 'the keyboard does not cover Save');
  assert.match(src, /setup \? \([\s\S]*testID="setup\.open"[\s\S]*onPress=\{openSettings\}/, 'with no address the empty thread leads to Settings');
  assert.match(src, /canShow\('toss', thread\)/);
  assert.match(src, /canShow\('push', thread\)/);
  assert.match(src, /Linking\.openSettings\(\)/);
});

test('MotionButton forwards testID onto Pressable and GlassSurface/PhoneLookModule hide blur backdrop from accessibility', () => {
  const mbSf = parseTsx('src/ui/MotionButton.tsx');
  let pressableForwardsTestId = false;
  const walkMb = (node: tsType.Node) => {
    if (ts.isJsxOpeningElement(node) && node.tagName.getText(mbSf) === 'Pressable') {
      for (const prop of node.attributes.properties) {
        if (ts.isJsxAttribute(prop) && prop.name.getText(mbSf) === 'testID' && prop.initializer?.getText(mbSf) === '{testID}') {
          pressableForwardsTestId = true;
        }
      }
    }
    ts.forEachChild(node, walkMb);
  };
  walkMb(mbSf);
  assert.equal(pressableForwardsTestId, true, 'MotionButton must forward testID directly onto Pressable');

  const glassSrc = fs.readFileSync('src/ui/GlassSurface.tsx', 'utf8');
  assert.match(glassSrc, /pointerEvents="none"/);
  assert.match(glassSrc, /accessible=\{false\}/);
  assert.match(glassSrc, /accessibilityElementsHidden/);

  const swiftSrc = fs.readFileSync('modules/look/ios/PhoneLookModule.swift', 'utf8');
  assert.match(swiftSrc, /isUserInteractionEnabled\s*=\s*false/);
  assert.match(swiftSrc, /isAccessibilityElement\s*=\s*false/);
  assert.match(swiftSrc, /accessibilityElementsHidden\s*=\s*true/);
});

test('makeTalkGate queues cold-start composer.talk taps until Keychain door loads and cancels on End or missing door', () => {
  const calls: string[] = [];
  const target = {
    talk: () => { calls.push('talk'); },
    end: () => { calls.push('end'); },
  };

  // 1. Early tap before Keychain resolves fires once when talk attaches
  const g1 = makeTalkGate();
  g1.pressTalk();
  g1.pressTalk();
  assert.equal(g1.hasQueued(), true);
  g1.doorResolved(true);
  assert.equal(g1.hasQueued(), true, 'door found: keep queued press until makeTalk attaches');
  g1.attach(target);
  assert.deepEqual(calls, ['talk']);
  assert.equal(g1.hasQueued(), false);

  // Subsequent presses go straight to target
  g1.pressTalk();
  g1.pressEnd();
  assert.deepEqual(calls, ['talk', 'talk', 'end']);
  g1.detach(target);

  // 2. End cancels a queued cold-start press
  calls.length = 0;
  const g2 = makeTalkGate();
  g2.pressTalk();
  g2.pressEnd();
  g2.attach(target);
  assert.deepEqual(calls, [], 'End before attach must cancel queued talk');

  // 3. Missing door (no address saved yet) clears queued press so saving Settings later does not auto-talk
  const g3 = makeTalkGate();
  g3.pressTalk();
  g3.doorResolved(false);
  assert.equal(g3.hasQueued(), false);
  g3.attach(target);
  assert.deepEqual(calls, [], 'missing door must drop early press');
  g3.pressTalk();
  assert.deepEqual(calls, ['talk']);
});
