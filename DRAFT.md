# DRAFT: her app, the "now" list (the 8 themes as data, the start with no flash, the 12-hour Eastern helper, the new server lines)

A draft of a lane, not a release. Nothing here decides a screen: no screen of the blueprint is built.

## Base
`7313275` (main of the app's repository: "slice 1 B8: a random lock on every served path ..."). Current with main at the time of writing.

## Commits (branch `lane/app-now`)
- `e5f7ce9` the 8 themes as data in one token contract, Night Blue first, with a test against the looks
- `35816a7` one helper for 12-hour Eastern time, month first, with tests across both clock changes, midnight and the new year
- `30a8030` the new server lines as types and in the door stub behind `needs`, with tests
- `a6b10d5` the start with no flash (a config plugin, tested on the iOS template)
- this file

## Files
- NEW `src/look/themes.ts`, `src/look/themes.test.ts`: his 8 themes in his order (nightblue, clean, peach, bluehour, zinc, orbit, bloom, dusk); one contract that all 8 fill: 36 colours in light and in dark, the glass (4 blur values), the motion (quick, move, enter, rewind, press), `name`, `home`. `colorsOf(id, mode)` follows the phone; with no mode, the theme's home. Generated once from each look's `tokens.json`; the test compares every value with the files when `LOOKS_DIR` names the looks' folder (it is not in this tree; without it that one test is skipped with a plain line).
- NEW `src/time/eastern.ts`, `src/time/eastern.test.ts`: `eastern(at)` gives `{ time: '9:42 PM', date: 'December 4', weekday: 'Fri', year }`. The US rule (second Sunday of March to first Sunday of November, 2:00 AM) is worked out in the file, so it does not lean on the time zone data of the phone's JavaScript engine (not checked on Hermes; this road needs no check).
- NEW `src/talk/needs.ts`, `src/talk/needs.test.ts`, `docs/NEEDS-FROM-SERVER-new.md`; CHANGED `src/talk/door-stub.ts`: the five new lines (rows 9 to 13): her list of live abilities first on a line, with guard (a) as code (`shown()`: the way back always); a yes record (ask, yes/no, record: once, exact action and target, before `until`); the toss (`POST /companion/toss`, a key against a second toss); her thread's history (oldest first, pages, never a wiped line); the wipe's word to the phone (kept until the phone says dropped, sent after her list at the next open), with guard (b) marked in the doc. The stub speaks them only when started with `needs` (CLI: `... [step] [needs]`); without it every line, route and count is as before (a test holds that; the cloud flow starts it with `step` only).
- NEW `plugins/with-first-frame.js`, `src/look/first-frame.test.ts`; CHANGED `app.json`, `App.tsx`: `userInterfaceStyle` is `automatic` (light and dark follow the phone); the plugin writes a colour set `FirstFrame` (Night Blue's page: light `#f5f5f7`, dark `#06070a`) into the asset catalog, points the launch screen's background at it, and sets it on React's root view through `customize(_:)`, the open override point of Expo's `ExpoReactNativeFactoryDelegate`. `App.tsx` draws its page in that colour and its text in the theme's ink from the first render (`useColorScheme()` reads the phone's mode at once). Layout and every testID are unchanged.

## What it assumed (check each before taking a part)
- The order and names of his 8 themes (blueprint, his choice of Nov 25); the 36 colour keys are the ones all 8 looks share; values as in the looks on Dec 5.
- No theme switch exists yet, so the first frame is Night Blue's. When slice 2 brings the switch: the launch screen of iOS cannot change by a stored choice; the root view and the first JS frame must read the stored theme before the first render (the blueprint names a synchronous store for it).
- Expo SDK 58 / RN 0.88 as installed: Expo's iOS template has `SplashScreen.storyboard` with a system background, and its `AppDelegate.swift` has `// Extension point for config-plugins` inside `ReactNativeDelegate`; the plugin stops the build when either is gone. `expo-system-ui` and `expo-splash-screen` are not installed, so `backgroundColor` in app.json would not reach iOS; the plugin needs no new package.
- The colour-set format is the one in Expo's own `AssetContents.d.ts`; the storyboard's `namedColor` entry follows the shape of the template's own `systemColor` entry.
- Every name of a new server line is a proposal; her server's own run picks the final names and the stub follows.

## Its own tests and their output (Dec 5, through the lane's quiet tool, made-up data only)
```
npx tsc --noEmit                         exit 0   (before: exit 0)
npm test                                 tests 112, pass 111, fail 0, skipped 1 (the looks' compare: LOOKS_DIR not given)   (before: tests 92, pass 92)
LOOKS_DIR=<the looks' folder> npm test   tests 112, pass 112, fail 0, skipped 0
npm run test:stub                        tests 12, pass 12, fail 0
```
New tests: themes 4, eastern 5, needs 8, first frame 3.

## Kinds of proof
- L (this PC): the theme data equals the looks; every colour parses with React Native's own colour parser; the Eastern helper equals Node's own time zone data every 5 minutes over 13 days (both changes of 2026 to 2028, the new year, a leap day); the five lines on the stub; the plugin run by Expo's own mod engine on Expo's iOS template (an iOS prebuild does not run on Windows).
- S (simulator in the cloud): NOT RUN (no push from a lane). The next cloud run shows whether Xcode builds the storyboard with the named colour and the Swift override.
- P, not proved: no flash seen on his phone at a cold start, in light and in dark; the colours on his screen.

## What it did not do
- No screen of the blueprint, no theme switch, no font file (each needs his yes), no voice light, no client use of the new lines (slices 2 to 5).
- Not checked: that Xcode compiles the plugin's output (S); Hermes' own Intl (not used).

## How a lazy build could fake it, and what stops it
- Theme values typed by hand or copied from a summary: the compare with each look's `tokens.json` fails on one changed value; a value the phone cannot draw (a gradient) fails the parser test.
- A time helper that uses a fixed offset: the DST tests fail (a hand mutation of the start hour turned 2 of 5 red).
- A stub that says yes to everything or sends the wipe word once: the refusal cases and the second-open case fail (a yes usable twice, and a dropped word sent again, each turned the test red by a hand mutation).
- A plugin that adds its lines again on each prebuild: the mod engine runs twice in the test, and "once" is checked (a hand mutation that drops the guard turned it red).
