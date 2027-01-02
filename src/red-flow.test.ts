// What a red flow of the cloud says about itself (.maestro/red.mjs): the red step, what stood on the glass, and what became of each finger the tool played.
// The lines are those of a simulator's own log, with made-up numbers.
//   node --test src/red-flow.test.ts
/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.join(import.meta.dirname, '..'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'red-flow-test-'));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const by = (s: string, who: string, says: string) => `2026-01-02 10:00:${s}0000+0000  localhost ${who}: ${says}`, hid = (s: string, says: string) => by(s, 'backboardd[39]', `[com.apple.BackBoard:TouchEvents] ${says}`);
const plays = (s: string, where: string, held: string) => [by(s, 'testmanagerd[55]', '[com.apple.dt.xctest:Default] Synthesizing event with implicit confirmation interval 5: '), "<XCSynthesizedEventRecord 'Single-Finger Touch Action display 0'>", 'Path 1:', `\tTouch down at ${where}, offset=0.00s`, `\tTouch up at ${where}, offset=${held}s`];
const gets = (s: string, who = 'madeup[77]') => by(s, who, '(UIKitCore) [com.apple.UIKit:EventDispatch] Sending UIEvent type: 0; subtype: 0; to window: <UIWindow: 0x1>; contextId: 0x4D');
const ends = (s: string, contacts = '') => [hid(s, `cancel -- digitizer did disappear:<BKDirectTouchState: 0x1; touchScreen; builtin; senderID: 0x10; contacts: contacts: [${contacts}]; destinations: []; latentSystemGestureDestinations: ()>`), hid(s, 'touchstats 10-<main> events starting 0.6s ago: ['), '    down: 1,', '    destinations: {', '        madeup.77 contextID 4D: {', '            touchIDs: 26;', '        };', '    },', ']',
  by(s, 'testmanagerd[55]', '[com.apple.dt.xctest:Default] Event '), 'Path 1:', '\tTouch down at 9.0, 9.0, offset=0.00s', '\tTouch up at 9.0, 9.0, offset=9.00s confirmed by TouchEventsCompleted.'];   // it says once more what it played: no second finger
function said(name: string, log: string[]) {
  const at = path.join(tmp, name, '2026-01-02_100000', 'f0'), part = (id: string, words: string, selected = 'false') => ({ attributes: { 'resource-id': id, accessibilityText: words, bounds: '[0,0][9,9]', selected } });
  for (const d of ['logs', 'screen-hierarchy']) fs.mkdirSync(path.join(at, d), { recursive: true });
  fs.writeFileSync(path.join(at, 'logs', 'device-simulator.log'), `${log.join('\n')}\n`);
  fs.writeFileSync(path.join(at, 'screen-hierarchy', 'step-002.json'), JSON.stringify({ children: [part('bar-seat', 'Talk'), part('bar-teach', 'Teach', 'true'), { attributes: { accessibilityText: 'A line of hers without a name', bounds: '[1,1][2,2]' }, children: [{ attributes: { bounds: '[1,1][2,2]' } }] }] }));
  fs.writeFileSync(path.join(at, 'commands.json'), JSON.stringify([{ command: { tapOnElement: {} }, metadata: { status: 'COMPLETED', timestamp: 0, duration: 1 } }, { command: { assertConditionCommand: { id: 'bar-seat' } }, metadata: { status: 'FAILED', timestamp: 1000, duration: 17_000 } }]));
  const r = spawnSync(process.execPath, [path.join(root, '.maestro', 'red.mjs'), path.join(tmp, name), 'madeup'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.split('\n');
}

test('a red flow says its red step, the parts on the glass with the chosen one, and for each finger how long it lay on the app and how it ended', () => {
  const lines = said('one', [
    ...plays('01.00', '1.0, 1.0', '3.00'), hid('01.01', 'contact 2 presence: touching'), gets('01.02'), by('01.40', 'madeup[77]', '[phone-sound:sound] open: road A'), gets('04.03'), hid('04.01', 'contact 2 presence: none'), ...ends('04.10'),                       // whole
    ...plays('11.00', '2.0, 2.0', '3.00'), hid('11.01', 'contact 2 presence: touching'), gets('11.02'), hid('11.03', 'ignoring digitizer event from unknown senderID'), gets('14.05'), ...ends('14.04', 'pathIndex: 2'),   // taken away at its end
    ...plays('21.00', '3.0, 3.0', '0.10'), hid('21.03', 'ignoring digitizer event from unknown senderID'), ...ends('21.05'),                                                                              // it never came
    ...plays('31.00', '4.0, 4.0', '0.10'), hid('31.01', 'contact 2 presence: touching'), gets('31.02', 'another[78]'), hid('31.11', 'contact 2 presence: none'), ...ends('31.12'),                         // it went to another app
    by('41.00', 'testmanagerd[55]', '[com.apple.dt.xctest:Default] Synthesizing event: '), "<XCSynthesizedEventRecord 'key'>", ...ends('41.05')]);                                                       // a key, no finger
  assert.match(lines[0], /^the red step: .*bar-seat/); assert.match(lines[1], /from 00:00:01\.000 on, for 17\.0 s/);
  assert.ok(lines.includes('  bar-seat: Talk  [0,0][9,9]') && lines.includes('  bar-teach (chosen): Teach  [0,0][9,9]') && lines.includes('  (no name): A line of hers without a name  [1,1][2,2]'));
  assert.deepEqual(lines.filter((x) => / played for /.test(x)), [
    '  10:00:01.000 at 1.0, 1.0, played for 3.00 s: ON THE APP from 10:00:01.020 for 3.01 s (2 words of it, the first 10 ms after it came down); for the simulator it came down and was lifted after 3.00 s, and it went to madeup; then the app\'s sound: 10:00:01.400 open: road A',
    '  10:00:11.000 at 2.0, 2.0, played for 3.00 s: ON THE APP from 10:00:11.020 for 3.03 s (2 words of it, the first 10 ms after it came down); for the simulator it came down and was TAKEN AWAY after 3.03 s, and it went to madeup',
    '  10:00:21.000 at 3.0, 3.0, played for 0.10 s: NEVER ON THE APP; for the simulator it NEVER CAME DOWN, and it went to madeup',
    '  10:00:31.000 at 4.0, 4.0, played for 0.10 s: NEVER ON THE APP; for the simulator it came down and was lifted after 0.10 s, and it went to madeup']);
  assert.equal(lines.filter((x) => /^      .*unknown senderID/.test(x)).length, 2, 'the simulator\'s own lines stand under a finger that was not whole');
  assert.ok(!lines.some((x) => /^      10:00:0/.test(x)), 'and not under one that was, unless it is the last');
});

test('every flow of the cloud runs with a folder of its own, and a red one is kept and read before the next one starts the app anew', () => {
  const yml = fs.readFileSync(path.join(root, '.github', 'workflows', 'ios-sim.yml'), 'utf8').replaceAll('\r\n', '\n'), ran = [...yml.matchAll(/^ +(?:for f in ([\w ]+); do |if |)flow (?:"\$f"|(\w+)) /gm)].flatMap((m) => (m[1] ?? m[2]).split(' '));
  assert.deepEqual(ran, ['f8', 'f4', 'f11', 'f1', 'f17', 'f12', 'f2', 'f3', 'f5', 'f9', 'f18', 'f7', 'f13', 'f14', 'f6', 'f21', 'f23', 'f16', 'f22', 'f20', 'f19', 'f10', 'f15']);   // before Jan 2: one after the other on one simulator, more than an hour. Now four of them, each with its share after F8, which keeps the door
  assert.deepEqual([...ran].sort(), fs.readdirSync(path.join(root, '.maestro')).filter((f) => f.endsWith('.yml')).map((f) => f.slice(0, -4)).sort());
  assert.match(yml, /maestro test [\s\S]{0,300}--debug-output "\$RUNNER_TEMP\/flows\/\$2"[^\n]+ && return 0\n[^\n]+red-flows[^\n]+\n +node \.maestro\/red\.mjs "\$RUNNER_TEMP\/red-flows\/\$2" "\$exe"/);
  assert.match(yml, /path: \$\{\{ runner\.temp \}\}\/red-flows\n/);
  assert.equal(yml.match(/^[^#\n]*maestro test /gm)?.length, 1);
});

test('F11 reads the glass after a talk that ended by his silence, in a place and carried Home: her answer, and under it the note, once; its pictures stay with a green run too', () => {
  const read = (f: string) => fs.readFileSync(path.join(root, f), 'utf8').replaceAll('\r\n', '\n'), flow = read('.maestro/f11.yml').split('\n# b. '), yml = read('.github/workflows/ios-sim.yml');
  assert.equal(flow.length, 2);
  for (const [half, where] of [[flow[0], 'teach'], [flow[1], 'home']]) assert.match(half, new RegExp(`ROUTE: "/quiet"[\\s\\S]*\\n- assertVisible:\\n    id: "hers"[\\s\\S]*\\n    id: "note"\\n    text: 'I heard nothing more, so I stopped listening\\\\\\.'\\n    below:\\n      id: "whole"\\n- assertNotVisible:[^\\n]*\\n    id: "note"\\n    index: 1\\n- takeScreenshot: ${where}\\n`));
  assert.match(flow[0], /\n- takeScreenshot: teach\n[\s\S]*\n- tapOn:\n    id: "place-teach"\n[^\n]*\n- assertNotVisible:\n    id: "note"\n- assertNotVisible:\n    id: "hers"\n/, 'his next touch on the page takes both');
  assert.match(yml, /path: \$\{\{ runner\.temp \}\}\/flows\/\*\*\/takeScreenshot\/\*\.png\n/);
});

test('no touch of a flow waits for her light to stand still, and a flow that needs a door does not run without one', () => {
  // Maestro 2.12.1, IOSDriver.waitForAppToSettle: three seconds for a picture that stands still, then the whole glass is read until two readings are alike, ten times at most or
  // for as long as waitToSettleTimeoutMs says. Her light never stands still: before this limit a touch read the glass 21 times and took 21 to 220 seconds (a run on Dec 27)
  let all = 0;
  for (const f of fs.readdirSync(path.join(root, '.maestro')).filter((x) => x.endsWith('.yml'))) {
    for (const step of fs.readFileSync(path.join(root, '.maestro', f), 'utf8').replaceAll('\r\n', '\n').split(/\n(?=- |#|\n)/).filter((x) => /^- (tapOn|doubleTapOn|longPressOn|swipe|scroll)/.test(x))) { all++; assert.match(step, /\n    waitToSettleTimeoutMs: 500\s*$/, `${f}: ${step}`); }
  }
  assert.ok(all > 50, `the touches of all flows are found: ${all}`);
  const yml = fs.readFileSync(path.join(root, '.github', 'workflows', 'ios-sim.yml'), 'utf8').replaceAll('\r\n', '\n');
  assert.match(yml, /\n +flow f8 f8 \|\| red=1\n[\s\S]{0,1200}grep -q '"lines":0'; then [^\n]+ exit 1; fi\n +echo "DOOR=kept" >> "\$GITHUB_ENV"\n[^\n]+\n +if \[ "\$PART" = 1 \]; then\n +for f in f4 /);
  assert.match(yml, /- name: F10, [^\n]+\n        if: \$\{\{ !cancelled\(\) && env\.DOOR == 'kept' && matrix\.part == 4 \}\}\n/);
});

test('the cloud runs the flows on four simulators at once: every one of them counts, and only the two tries do not, and F16 and F20 until they were green here', () => {
  const yml = fs.readFileSync(path.join(root, '.github', 'workflows', 'ios-sim.yml'), 'utf8').replaceAll('\r\n', '\n'), from = yml.indexOf('          if [ "$PART" = 1 ]; then'), shares = yml.slice(from, yml.indexOf('\n          exit $red', from)).split(/\n          (?:elif|else)/);
  assert.match(yml, /\n        part: \[1, 2, 3, 4\]\n    timeout-minutes: /, 'no part is allowed to be red'); assert.match(yml, /\n      PART: \$\{\{ matrix\.part \}\}\n/); assert.match(yml, /\n      fail-fast: false /);
  assert.equal(shares.length, 4); assert.deepEqual(shares.map((s) => [...s.matchAll(/flow f6 /g)].length), [0, 0, 0, 1]); assert.ok(shares.every((s) => /\|\| red=1/.test(s)));
  assert.match(shares[3], /\n            if \[ "\$GITHUB_EVENT_NAME" = workflow_dispatch \]; then\n              for t in 1 2; do\n[^\n]+\n                if flow f6 "f6-try-\$t"; then f6=[^\n]+\n              done\n/, 'F6 was never green here: a try, and only in a run that somebody starts by hand');
  assert.match(shares[2], /\n            flow f7 f7 \|\| red=1\n?$/, 'F7 is the last of its share'); assert.ok(!/flow (?:"\$f"|\w+) [^\n]*\|\| echo /.test(yml), 'what a flow says is never only printed'); assert.match(yml, /- name: F7, no file of her sound[^\n]+\n        if: \$\{\{ !cancelled\(\) && matrix\.part == 3 \}\}\n/);
  for (const name of ['red-flows', 'glass']) assert.ok(yml.includes(`\n          name: ${name}-\${{ matrix.part }}\n`), `${name}: four parts cannot keep a file under one name`);
  assert.match(yml, /\n        if: [^\n]+matrix\.part == 2 \}\}\n        continue-on-error: true\n        timeout-minutes: 10\n[\s\S]{0,300}\n          flow f16 f16\n\n/);
});

test('F10 is a try: it comes after every flow that counts, has two tries, and can make the run neither red nor longer than its own minutes', () => {
  const yml = fs.readFileSync(path.join(root, '.github', 'workflows', 'ios-sim.yml'), 'utf8').replaceAll('\r\n', '\n'), from = yml.indexOf('      - name: F10, '), step = yml.slice(from, yml.indexOf('\n\n', from));
  assert.match(step, /\n        continue-on-error: true\n        timeout-minutes: 10\n/);
  assert.match(step, /\n          for t in 1 2; do\n[^\n]+\n            if flow f10 "f10-try-\$t"; then [^\n]+; exit 0; fi\n          done\n/);
  assert.match(yml, /\{ declare -p exe; declare -f flow; \} > "\$RUNNER_TEMP\/flow\.sh"/); assert.match(step, /\n          \. "\$RUNNER_TEMP\/flow\.sh"\n/);
  assert.ok(yml.indexOf('- name: F7, no file of her sound') < from, 'what F7 has left behind is looked at before F10 starts the app anew');
  assert.ok(yml.indexOf('path: ${{ runner.temp }}/red-flows') > from, 'and the folder of a red try is kept like every other');
});
