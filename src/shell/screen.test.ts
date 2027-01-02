// The promises of the screen that the cloud's flows and a first start on a phone rest on, and the gate for an early touch:
// - every control that a flow of .maestro uses is drawn; she can be talked to from the first moment; the keyboard covers nothing he needs;
//   nothing is shown that her side does not name; her name is not in this public folder;
// - the parts of the old screen that still lie in src/ui keep their own promises;
// - makeTalkGate() keeps a touch that comes before the Keychain has answered, until it has.
//   node --test src/shell/screen.test.ts
/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type tsType from 'typescript';
import { pillBottomOffset } from '../glass/bar/geometry.ts';
import { handlesOf } from '../glass/handles.ts';
import type { Now } from '../glass/her.ts';
import { homeSays } from '../glass/home/says.ts';
import { bar as measures } from '../look/measures.ts';
import { closedTo, PLACES } from '../look/places.ts';
import { NOTES, WORDS } from '../look/words.ts';
import { makeTalkGate } from './boot.ts';

const require = createRequire(import.meta.url);
const ts = require('typescript') as typeof tsType;

function parseTsx(filePath: string): tsType.SourceFile {
  const src = fs.readFileSync(filePath, 'utf8');
  return ts.createSourceFile(filePath, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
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

// ---- what follows was asked of the old screen (App.tsx up to Dec 26, 2026) and is asked of the glass that took its place. Where a promise reads
// otherwise than before, the reason stands with it.
const GLASS = 'src/glass', tsx = fs.readdirSync(GLASS, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.tsx')).map((f) => path.join(GLASS, f));
const text = (file: string) => fs.readFileSync(file, 'utf8');

// every name that a part of the glass can bear: the words of its testID, and what a name with a changing end begins with. marks: the sentences whose
// marked words he can touch (onHandle); those words are named after their sentence: <name>-0, <name>-1 (Words.tsx)
function namesIn(file: string) {
  const sf = parseTsx(file), whole = new Set<string>(), begins = new Set<string>(), marks = new Set<string>();
  const words = (n: tsType.Node, marked: boolean) => { if (ts.isStringLiteral(n)) { whole.add(n.text); if (marked) marks.add(n.text); } else if (ts.isTemplateHead(n)) begins.add(n.text); else ts.forEachChild(n, (m) => words(m, marked)); };
  const named = (n: tsType.Node, name: string): n is tsType.JsxAttribute => ts.isJsxAttribute(n) && n.name.getText(sf) === name;
  const walk = (n: tsType.Node) => { if (named(n, 'testID') && n.initializer) words(n.initializer, n.parent.properties.some((a) => named(a, 'onHandle'))); else ts.forEachChild(n, walk); };
  walk(sf);
  return { whole, begins, marks, src: text(file) };
}

test('every control that a flow of the cloud touches or reads is drawn in the glass, by that name', () => {
  const ids = maestroFlowIds(), parts = tsx.map(namesIn);
  for (const id of ['light', 'name', 'his', 'hers', 'says', 'note', 'bar-pen', 'bar-end', 'composer.field', 'composer.send', 'settings.address', 'settings.save', 'settings.build']) assert.ok(ids.includes(id), `the flows no longer look at ${id}`);
  for (const id of ids) {
    const there = parts.some((p) => p.whole.has(id) || p.marks.has(/^(.+)-\d$/.exec(id)?.[1] ?? '') || [...p.begins].some((b) => id.startsWith(b) && (p.src.includes(`'${id.slice(b.length)}'`) || PLACES.some((x) => x.id === id.slice(b.length)))));
    assert.ok(there, `no part of the glass bears the name ${id}, which a flow of .maestro uses`);
  }
  assert.match(text(`${GLASS}/Words.tsx`), /testID=\{testID && i === first\(h\) \? `\$\{testID\}-\$\{h\}` : undefined\}/, 'a marked word is named after its sentence');
});

test('from the first moment a touch on her talks, and what she does can be read at any time', () => {
  // before: composer.talk stood on the one screen without any condition. Now she herself is that control: on Home her light, in a place her seat in
  // the bar, where a hold talks. The one condition round her light is that she sits in her seat meanwhile
  // (Until he wrote in a place she took no touch there at all: the bar was his field, and her small light in the corner was a picture. Now a touch on it
  // means what it means on Home while he writes: back to talking)
  const root = text(`${GLASS}/Glass.tsx`), bar = text(`${GLASS}/bar/Bar.tsx`);
  assert.match(root, /const hers = \(sits && !writing\) \|\| over === 'stand' \? null : <Pressable testID="light"/);
  assert.match(root, /const \[herX, herY, reach\] = sits \? \[cornerX, cornerY, light\.seat\] : /, 'in a place she takes it where she is drawn: in her corner');
  assert.match(root, /\(cornerX - width \/ 2\) \* k, y = seatY \+ \(cornerY - seatY\) \* k/, 'and she is drawn where she takes it');
  assert.ok(root.indexOf('{hers}') > root.indexOf('accessibilityLabel={WORDS.close}'), 'over the part that closes his field, so that this one does not take her touch');
  assert.match(root, /onPress=\{touched\}/);
  // its one soft tick goes out with the touch, before the sound opens (T1): an iPhone keeps ticks silent while its microphone is open. (The first draft
  // of the glass gave it when she began to listen: nobody would ever have felt it.) Whoever has given her no door begins no talk;
  // before, he felt none, for nothing came of his touch. Now it leads to the page where he gives it, and has the same tick. So does a line he sends:
  // before, its arrow and Return did nothing at all, and a man who did not know why took them for dead
  assert.match(root, /if \(n\.open\) return; if \(n\.door !== 'reading'\) phone\.tick\('soft'\); if \(lost\(n\)\) \{ waits\.current = writing; lay\('door'\); \} else her\.touch\(by\); \}/);
  assert.match(text(`${GLASS}/home/WritingLine.tsx`), /const send = \(\) => \{ if \(busy \|\| !sends\) return; [^\n]*if \(lost\(now\)\) \{ talk\(\); return; \} if \(her\.write\(text\)\)/, 'his line goes out as before wherever she has a door');
  assert.match(root, /if \(over === 'door' \|\| !waits\.current\) return; waits\.current = false; if \(over === null\) setWriting\(true\); \}, \[over\]\);/, 'and the line he was writing is there again when her door has gone');
  assert.match(root, /else if \(!now\.open \|\| \(writing && listens\)\) talk\(\); else/, 'a touch on her begins it by the same way');
  // before: once a touch in the bar had brought the four names back, they stayed: on Home, in a place, after a touch on her. The talk went on under them with no End in sight
  assert.match(root, /const go = useCallback\(\(to: Where\) => \{\n    setNames\(false\);\n/, 'he arrives in a place, and on Home, with the talk\'s signs, also where he touched the place he stands in');
  assert.match(root, /else \{ setNames\(false\); setWriting\(false\); her\.touch\(\); \} \}, does = seatDoes\(now\.open, names, at, over\);/, 'and so after a touch on her');
  assert.match(root, /if \(over !== null\) \{ setLaid\(over\); setNames\(false\); return; \}/, 'and when he comes back from a page or a list that he opened meanwhile');
  assert.match(root, /if \(does === 'turn'\) her\.touch\(\); else if \(does === 'home'\) go\('home'\); else if \(does === 'write'\) write\(true\); else setNames\(does === 'names'\);/, 'and after one on her seat (back.ts, and its test in glass.test.ts)');
  // before: her whole answer and the page behind her name covered the bar in a talk too, and with it every sign that she heard him, and the way to end it
  assert.match(root, /rides = carried\(over, now\.open\), sits = \(at !== 'home' && over === null\) \|\| rides;/, 'she sits in the bar there, and not over the page as well');
  assert.match(root, /aside=\{over !== null && !FOLDS\.includes\(over\) && !rides\}/); assert.match(root, /talks = now\.open && !writing && \(!names \|\| rides\);/);
  assert.match(root, /onPen=\{\(\) => \{ if \(rides\) setOver\(null\); write\(true\); \}\}/, 'the pen takes the page down: no writing line lies over a page');
  assert.match(root, /\{rides \? <Pressable testID="above" accessible=\{false\} style=\{styles\.above\} onPress=\{\(\) => \{ if \(Math\.abs\(pull\.value\) <= 2\) lay\(null\); \}\} \/> : null\}\n +\{hers\}/, 'and a touch leads back from it all the same: her light has gone into the bar, and the dark part where it stood takes the touch');
  // what stands at the page's foot stands over the bar, and stays there when the talk is over: his silence ends one too, perhaps while his thumb is on its way (the walk: home carried, stays)
  assert.match(text(`${GLASS}/here.ts`), /if \(size\.foot > most\) setMost\(size\.foot\); return Math\.max\(sheet\.foot, most, size\.foot\);/);
  assert.match(text(`${GLASS}/Sheet.tsx`), /const room = useFoot\(\);/); assert.match(text(`${GLASS}/behind/About.tsx`), /foot = useFoot\(\);/);
  assert.match(text(`${GLASS}/behind/About.tsx`), /if \(now\.open\) her\.end\(\); glass\.lay\('about-door'\);/, 'her door ends a talk, by every way to it: the keyboard on it would cover the bar');
  assert.equal(root.match(/tick\('soft'\)/g)?.length, 1);
  assert.equal(root.match(/\{hers\}/g)?.length, 1, 'her touch area stands at one place of the tree, so that a finger never loses it');
  assert.match(root, /onHold=\{\(\) => \{[^}]*else talk\(\); \}\}/);
  // before: onLongPress stood in Bar.tsx itself. Now the hold is part of one rule for every touch of the bar (bar/finger.ts), and bar/finger.test.ts
  // drives that rule on React Native's own press code
  assert.match(bar, /onSeat, holds: talk \? undefined : onHold/);
  assert.match(bar, /onAccessibilityAction=\{holds\} \{\.\.\.finger\.on\(\{ does, holds, onPressIn, onPressOut \}\)\}/);
  for (const file of tsx) assert.doesNotMatch(text(file), /<Modal\b/, `${file}: nothing of hers stands in a window of its own`);
  // before: voice.state was a word on the screen. Now her light says it, and these words are its value for a voice that reads the screen (and for the flows)
  assert.match(root, /const says = WORDS\.states\[now\.away \? 'away' : now\.state\]/);
  assert.match(root, /aria-valuetext=\{says\}/);
  assert.match(bar, /'aria-valuetext': says/);
  assert.deepEqual(Object.keys(WORDS.states).sort(), ['away', 'idle', 'listening', 'speaking', 'thinking']);
  // before: voice.said, voice.words, thread.note and thread.status.text were drawn also when they were empty. Now a line that says nothing is not
  // drawn; whether home answers is the value of her name, and Home says it when it does not
});

test('the keyboard covers neither what he writes nor the way to keep her address', () => {
  // before: a KeyboardAvoidingView with iOS padding. Now the bar itself is the writing line and rides up: its lower edge stands overKeys px over the keyboard
  const root = text(`${GLASS}/Glass.tsx`), start = text('App.tsx');
  assert.match(start, /Keyboard\.addListener\('keyboardWillChangeFrame', \(e\) => covers\(Math\.max\(0, Dimensions\.get\('window'\)\.height - e\.endCoordinates\.screenY\)\)\)/);
  assert.match(start, /Keyboard\.addListener\('keyboardWillHide', \(\) => covers\(0\)\)/);
  assert.match(root, /useEffect\(\(\) => phone\.keyboard\(setKeys\), \[phone\]\)/);
  assert.match(root, /lift=\{writing && keys \? keys \+ bar\.overKeys - pill : 0\}/);
  assert.ok(measures.overKeys > 0);
  for (const safe of [0, 34]) for (const keys of [260, 336]) { const pill = pillBottomOffset(safe, measures.bottomTuck, measures.bottomMin); assert.equal(pill + (keys + measures.overKeys - pill), keys + measures.overKeys, 'the pill stands over the keys on every phone'); }
  assert.match(root, /field=\{writing \? \{ lines, node: <WritingLine/);
  assert.match(text(`${GLASS}/Scroll.tsx`), /automaticallyAdjustKeyboardInsets/, 'a list makes room for the keyboard: the three lines of her door and "Keep it" stand in one');
  assert.match(text(`${GLASS}/Sheet.tsx`), /<Scroll /);
  assert.match(text(`${GLASS}/behind/Door.tsx`), /<Sheet [\s\S]*settings\.\$\{f\}[\s\S]*settings\.save[\s\S]*<\/Sheet>/);
  // before: Send took the keyboard away, because it covered the thread. Now nothing of hers stands under the keyboard, so he can write on at once;
  // a touch beside the line, or a swipe down on it, takes the keyboard away (the design, 12.3)
  assert.match(root, /writing \? <Pressable accessibilityLabel=\{WORDS\.close\} style=\{StyleSheet\.absoluteFill\} onPress=\{\(\) => write\(false\)\} \/> : null/);
});

test('of the three lines of her door one alone is hidden: the second part of the key', () => {
  // before: both parts were. Two hidden fields, one under the other, are "a new password, and once more" to an iPhone: its "Strong Password" took the place of the
  // keyboard, each letter of the first part went into the second as well, and the first was empty when he kept them (the cloud's iPhone, December 27). The first
  // part is a name and no secret, and he can read whether he pasted it whole
  const page = text(`${GLASS}/behind/Door.tsx`), fields = [...(/const FIELDS = \[([^\]]+)\]/.exec(page)?.[1] ?? '').matchAll(/'(\w+)'/g)].map((m) => m[1]), hides = [...page.matchAll(/secureTextEntry=\{([^}]+)\}/g)].map((m) => m[1]);
  assert.deepEqual(fields, ['address', 'clientId', 'clientSecret']); assert.equal(hides.length, 1);
  assert.deepEqual(fields.filter((f) => new Function('f', `return ${hides[0]};`)(f)), ['clientSecret']);
});

test('whatever rises over a page can be left from wherever a thumb lies, one step at a time', () => {
  // before: only the strip at a sheet's upper edge and its foot took the pull, and a page without a button of its own was a trap to a man who did not know that
  const root = text(`${GLASS}/Glass.tsx`), own = (fs.readdirSync(GLASS, { recursive: true }) as string[]).filter((f) => f.endsWith('.tsx') && /<Sheet [^\n]*onPast=/.test(text(`${GLASS}/${f}`))).map((f) => f.replaceAll('\\', '/'));
  assert.match(text(`${GLASS}/Sheet.tsx`), /onPast=\{onPast \?\? pulled\}/);
  assert.deepEqual(own, ['behind/About.tsx'], 'the page about her alone does something else first: it folds her sentence that is open');
  assert.match(root, /lifts = over !== null && over !== 'stand' && !FOLDS\.includes\(over\)/, 'and by her small light over it');
  // before: with a door kept a touch on it began a talk under the sheet: she grew bright, no word came, and neither the talk nor its End could be seen. In an open talk it
  // ended his turn or stopped her. Now it is that step in every state (back.ts, and its test in glass.test.ts), and a talk that is open goes on
  assert.match(root, /const back = goesBack\(over, now\.open\), touched = \(\) => \{ if \(Math\.abs\(pull\.value\) > 2\) return; if \(back\) lay\(null\); else if /);
  assert.match(root, /accessibilityLabel=\{back \? WORDS\.back : /, 'and it is called what it does');
  assert.match(root, /onPress=\{touched\}/); assert.doesNotMatch(root, /onLongPress/, 'a hold there is the same touch, told when the finger leaves');
  assert.match(root, /setOver\(\(was\) => \(o === null && was === 'about-door' \? 'about' : o\)\)/, 'her door goes back to the page it was opened from, and to no page that he did not open');
  assert.match(text(`${GLASS}/home/Home.tsx`), /if \(id\) g\.open\(id\); else if \(shows\?\.door\) lay\('door'\); else if \(shows\?\.phone\) g\.phone\.settings\(\);/);
  // before: a page she made lay over its sheet, and VoiceOver read the sheet: two that lie side by side and both say "only I" (seen in the cloud: no word of the page, and no way back, was in the phone's tree)
  assert.match(text(`${GLASS}/Sheet.tsx`), /accessibilityViewIsModal=\{!under\} accessibilityElementsHidden=\{!!under\}/); assert.match(text(`${GLASS}/kinds/Open.tsx`), /<Sheet testID="open" [^\n]*under=\{!!itself\}/);
  assert.match(text(`${GLASS}/behind/About.tsx`), /<Sheet [^\n]*under=\{door\}/, 'while her door lies over that page, a finger beside her light is for the door; the page under it took it before, and was left standing where the finger let go');
});

test('the writing line as he knows it: Return sends, nothing is corrected behind his back, the field stays his after Send, but in a talk it goes with his words; and it never lies over an open ear', () => {
  const line = text(`${GLASS}/home/WritingLine.tsx`);
  assert.match(line, /<TextInput [^\n]* multiline [^\n]*onSubmitEditing=\{send\} submitBehavior="submit" returnKeyType="send" autoCorrect=\{false\}/);
  // before: no words, no Send, and the line went at once. What he gives her needs no word; it is a while on its way, and the line goes when she has it: what did not get there is still in it
  assert.match(line, /sends = words !== '' \|\| given\.length > 0 \|\| busy;/);
  assert.match(line, /const send = \(\) => \{ if \(busy \|\| !sends\) return; [^\n]*field\.current\?\.focus\(\); \};/);
  assert.match(line, /if \(her\.write\(text\)\) \{ [^\n]*if \(now\.open && !given\.length\) \{ write\(false\); return; \} \}/, 'in a talk his line is for one turn (DESIGN 12.12)');
  assert.match(line, /const over = goesUp\.current && !now\.giving; [^\n]*if \(over && now\.open && !now\.given\.length && !now\.draft\) write\(false\);/, 'with a thing for her too, once she has all of it');
  assert.match(text(`${GLASS}/Glass.tsx`), /if \(now\.open && now\.ear !== 'shut'\) setWriting\(false\); \}, \[now\.open, now\.ear\]\);/, 'the Action button opens a talk, or her ear in one: a line over it would hide that she hears him, and the way to end it');
  assert.match(text(`${GLASS}/Glass.tsx`), /if \(now\.open && !writing && now\.draft && !had\.current\) \{ setOver\(\(was\) => \(carried\(was, true\) \? null : was\)\); setWriting\(true\); \} had\.current = now\.draft;/, 'words that come back to him in a talk bring the line back: they are never gone from both');
  assert.match(text(`${GLASS}/Glass.tsx`), /useEffect\(\(\) => \{ if \(now\.open\) \{ waits\.current = false; setOver\(\(was\) => \(SHEETS\.includes\(was\) \? null : was\)\); \} else setNames\(false\); \}, \[now\.open\]\);/, 'nor does a line that waited under her door come back over it, nor one of her sheets stay on it: the bar with its End would lie below the edge');
  // before: the pen ended a talk. A line that he writes in one is its next turn, and she answers it aloud (talk.ts, T4)
  const pen = /const write = useCallback\(([^\n]*)/.exec(text(`${GLASS}/Glass.tsx`))?.[1] ?? '';
  assert.match(pen, /setWriting\(on\)/); assert.doesNotMatch(pen, /\.end\(/, 'the pen ends no talk');
  assert.match(text(`${GLASS}/Glass.tsx`), /useEffect\(\(\) => \{ her\.writes\(writing\); \}, \[her, writing\]\);/, 'and the talk hears that he writes');
});

test('who thinks for her never looks chosen before home has said so, and what cannot be taken now takes no touch', () => {
  const line = text(`${GLASS}/places/Sentence.tsx`);
  assert.match(line, /if \(line\.waits === undefined\) setMine\(/, 'a sentence that waits for her never says his word by itself');
  assert.match(line, /<Animated\.View style=\{\{ paddingTop: above,[^\n]*opacity: line\.waits \? sizes\.dims : 1,/, 'while it is on its way all of it is dim');
  assert.match(line, /const touched = \(n: number\) => \{\n    if \(line\.waits\) return;/, 'and a second touch does nothing, nor does it fall through and close her names');
  assert.match(line, /off\.has\(w\) \? <View [^\n]*accessibilityState=\{\{ disabled: true \}\}[^\n]*<\/View> : <Press /);
  assert.match(text(`${GLASS}/behind/Names.tsx`), /useEffect\(\(\) => \{ if \(open\) her\.thinks\(true\); \}, \[open, her\]\);[^\n]*\n  useEffect\(\(\) => \(\) => her\.thinks\(false\), \[her\]\);/, 'home is asked anew each time he opens her names, and a note of what did not go through goes with them');
});

// before: three parts of the glass followed a talk, each for itself, and each came to its own end of it (home.test.ts)
test('what stands of a talk is followed once, by the root; in a place a note stands under her words, on ground that has cleared, and his next touch on the page gives the ground back', () => {
  assert.deepEqual(tsx.filter((f) => /useExchange\(/.test(text(f))).map((f) => path.basename(f)), ['Glass.tsx']);
  const talk = text(`${GLASS}/home/Exchange.tsx`), place = text(`${GLASS}/places/Page.tsx`);
  assert.match(talk, /transform: \[\{ translateY: note \? -low : 0 \}\]/, 'her words make room for the note, by as much as it is high');
  assert.match(talk, /\{note && !inHis \? <View key=\{note\} [^\n]*onLayout=/, 'it stands under his words only while no answer of hers stands there: before, a note could lie hidden with them');
  assert.match(place, /clear = stands\(exchange, now\.note\)/); assert.match(place, /opacity: clear \? 1 : 0/);
  // an iPhone's list does not scroll while a view around it has the touch (RCTScrollViewComponentView, _shouldDisableScrollInteraction): the outer one only hears of the touch, the one inside the list takes it
  assert.match(place, /<View style=\{\{ flex: 1 \}\} onStartShouldSetResponderCapture=\{\(\) => \{ setTimeout\(turned, 0\); return false; \}\}>/);
  assert.match(place, /<Scroll [^\n]*>\n +<View onStartShouldSetResponderCapture=\{unseen\} \{\.\.\.web\}>/, 'a line that has cleared away cannot be touched: one of them opens her ear');
});

test('a touch on her words: while they still arrive it finishes them; on words that rest on Home it opens the earlier talk, and in a place it is a touch on the page', () => {
  assert.match(text(`${GLASS}/home/Says.tsx`), /onPress=\{\(\) => \{ if \(arrived \|\| atOnce\) onRest\?\.\(\); else setAtOnce\(true\); \}\}/);
  assert.match(text(`${GLASS}/home/Home.tsx`), /onRest=\{shows\.text === now\.note \? undefined : g\.earlier\}/, 'a note leads nowhere: "Touch me and try again." must not open a list');
  assert.match(text(`${GLASS}/home/Exchange.tsx`), /onRest=\{now\.open \? undefined : home \? earlier : turned\}/, 'in a talk they lead nowhere: a touch beside her must not cover what she says next');
  assert.match(text(`${GLASS}/Glass.tsx`), /const earlier = useCallback\(\(\) => \{ if \(Math\.abs\(pull\.value\) <= 2 && her\.now\(\)\.earlier\.lines\.length\) lay\('earlier'\); \}, \[her, pull, lay\]\);/, 'a pull that begins on them stays a pull, and before their first talk there is nothing to open');
});

test('the hint of his first days stands only where a touch can keep it, and names her name only on a phone that hears it: this app is none', () => {
  // before: it stood there from the first moment also with a wrong address and with home asleep, though no talk was possible
  assert.match(text(`${GLASS}/home/Home.tsx`), /now\.fresh && now\.door === 'kept' \? [^\n]*now\.away \|\| !now\.can\.includes\('talk'\) \? 0 : 1 [^\n]*\{g\.phone\.hears \? HOME\.hintNamed : HOME\.hint\}/, 'home has answered, and named a talk');
  assert.doesNotMatch(text('App.tsx'), /\bhears\b/, 'the app has no ear for her name yet: who gives it one changes this line with it');
});

test('a first start on a real phone: clear of the island and the home bar, a way to give her address, and no control that her side does not name', () => {
  const root = text(`${GLASS}/Glass.tsx`), line = text(`${GLASS}/home/WritingLine.tsx`);
  assert.match(root, /insets = useSafeAreaInsets\(\), top = insets\.top \|\| page\.top, safe = insets\.bottom \|\| page\.bottom/);
  assert.match(root, /<SafeAreaProvider>/);
  assert.match(root, /<Bar width=\{width\} safe=\{safe\}/);
  // with no address she says so, and the words that ask for it lead to her door; with the microphone off they lead to the iPhone's Settings
  const now = { door: 'none', home: 'closed', note: '', can: [], earlier: { lines: [] }, holds: { says: null, things: [] } } as unknown as Now;
  const none = homeSays(now)!, mic = homeSays({ ...now, door: 'kept', note: NOTES.N9 } as Now)!;
  assert.equal(none.door, true); assert.equal(handlesOf(none.text).length, 1);
  assert.equal(mic.phone, true); assert.equal(handlesOf(mic.text).length, 1);
  // before: "my address" in her sentence about a wrong one looked like the same words with no address, and nothing answered a touch on them; the key's sentence the same. That is
  // what he meets when he mistypes one of the three
  for (const [note, words] of [[NOTES.N17, 'my address'], [NOTES.N18, 'the two parts of the key']] as const) { const is = homeSays({ ...now, door: 'kept', note } as Now)!; assert.deepEqual([is.door, handlesOf(is.text)], [true, [words]]); }
  assert.match(text(`${GLASS}/home/Exchange.tsx`), /to\.door \? \(\) => \{ if \(now\.open\) her\.end\(\); lay\('door'\); \}/, 'in a talk the same words lead there, and the talk is over: under her door it has no sign');
  // why he stands on that page, for as long as no door is kept: a line he sent, or a touch on her, may have led him there
  assert.match(text(`${GLASS}/behind/Door.tsx`), /settings\.\$\{f\}[\s\S]*settings\.save[\s\S]*\{now\.door === 'none' \? <View [^\n]*<Words testID="door-why" as="quiet" text=\{ABOUT\.why\}/, 'under the three lines and "Keep it", which the keyboard would cover if this stood over them');
  assert.match(text('App.tsx'), /settings: \(\) => \{ void Linking\.openSettings\(\); \}/);
  // before: canShow('toss') and canShow('push') held the screenshot, the voice note and the push switch back. Their screens are not in the glass at all
  // until her side has the door; what is there asks `can`
  assert.deepEqual(closedTo([]), ['think', 'see', 'make'], 'she names nothing: three places are closed');
  // before: the plus asked for `see`. That name opens a whole place; what he gives her with his words has a name of its own
  assert.match(line, /takes = !goes && !!pick && now\.can\.includes\('toss'\), full = [^;]*, hears = !goes && !!her\.note && !now\.open && now\.can\.includes\('note'\)/);   // not in an open talk either: she hears him there already
  assert.match(line, /\{takes && !on \? \([\s\S]{0,40}<Press testID="gives\.plus"/);
  assert.match(root, /holds = now\.can\.includes\('holds'\)/);
  // before: no screen knew of jobs/ at all. A change that waits for his yes is a card on the glass now, and Ask.tsx alone takes its words from jobs/approval.ts
  for (const file of tsx) assert.doesNotMatch(file.endsWith('Ask.tsx') ? text(file).replaceAll('jobs/approval.ts', '') : text(file), /companion\/(toss|push)|jobs\/|push\//, file);
  // the way back does not wait for her list (guard (a) of docs/NEEDS-FROM-SERVER-new.md): it stands wherever an address is kept
  assert.match(text(`${GLASS}/behind/Door.tsx`), /\{now\.door === 'kept' \? <WayBack \/> : null\}/);
});

test("this folder is public on its way to the cloud: her name stands nowhere in it; the app reads it from under its icon", () => {
  const name = new RegExp([76, 121, 114, 97].map((n) => String.fromCharCode(n)).join(''), 'i'), files = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const f = path.join(dir, e.name);
    return e.isDirectory() ? (['node_modules', '.git', '.expo', 'ios', 'dist', '.local'].includes(e.name) ? [] : files(f)) : /\.(png|ttf|jpg|wav)$/.test(e.name) ? [] : [f];
  });
  for (const f of files('.')) assert.doesNotMatch(text(f), name, f);
  // before: the whole name under the icon, with 'Her' behind it, written out here. Now the rule for both stands in her.ts (herName), with its own test
  assert.match(text('App.tsx'), /const NAME = herName\(PhoneLook\?\.getName\(\)\);[\s\S]*\bname: NAME,/);
});

test('Press puts its name onto the part that a finger meets', () => assert.match(text(`${GLASS}/look.tsx`), /<Pressable accessibilityRole=\{role\} accessibilityLabel=\{label\} aria-valuetext=\{value\} testID=\{testID\}/));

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
