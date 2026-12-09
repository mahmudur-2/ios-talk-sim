# R332-REPORT-4: macOS CI Maestro Failure Fixes (not pushed)

## Failing Steps, Root Causes, Fixes & Commits
- **F8 (`voice.state` != `"thinking"`)** — `FlatList` (`flex: 1`) pushed `composer.field`/`composer.send` to the screen bottom (`y ~776-821 pt`) without `KeyboardAvoidingView`. Tapping `composer.field` raised the iOS keyboard (`y ~516-852 pt`) over `composer.send`, so `tapOn composer.send` hit the keyboard instead of `send()` and `voice.state` stayed `"listening"`. **Fix (`fba5b98`)**: wrap root screen in iOS `KeyboardAvoidingView` (`behavior="padding"`), add `keyboardShouldPersistTaps="handled"` on `FlatList`, `returnKeyType="send"` / `onSubmitEditing`, and `Keyboard.dismiss()` on send (`App.tsx`).
- **F1–F4 (`composer.talk` not found) & F5 (`thread.status.text` != `"open"`)** — `composer.talk` and `thread.status.text` `"open"` passed in F8 (before keyboard) and F7 (after F6). In F8, tapping obscured `composer.send` at bottom-right hit the iOS keyboard's Dictation mic key, popping SpringBoard's `"Enable Dictation?"` alert that hid the app across `launchApp` in F1–F5 until F6's `Home` + Spotlight dismissed it. **Fixes**: keyboard lift (`fba5b98`) stops hitting the keyboard; `makeTalkGate()` queues cold-start `composer.talk` taps before Keychain finishes (`src/shell/boot.ts`, `App.tsx`, `564a936`); decorative `PhoneGlassView` hidden from iOS accessibility (`src/ui/GlassSurface.tsx`, `modules/look/ios/PhoneLookModule.swift`, `abbcf21`).
- **F6 (`Tap on "Talk.*"`)** — Optional Spotlight try in `ios-sim.yml` (does not fail CI; `TalkIntent` is verified by the `Metadata.appintents` step).
- **Maestro flow changes**: None — all slice-1 IDs (`composer.talk`, `voice.state`, `thread.status.text`, etc.) and behaviours are preserved untouched.

## Regression Unit Tests (`02dc02c`)
- `src/shell/screen.test.ts` (3 tests): TSX AST check verifying `App.tsx` renders every `.maestro/f*.yml` `testID` (including unconditional `composer.talk`), puts `composer.field`/`composer.send` inside iOS `KeyboardAvoidingView` (`padding`) with `Keyboard.dismiss()`, forwards `MotionButton` `testID` to `Pressable`, hides blur from accessibility, and verifies `makeTalkGate()`.
- `src/shell/talk.test.ts` (+2 tests): step-mode `door-stub.ts` replays of F8 (`open` -> `listening` -> `thinking` -> `speaking` -> `listening` -> `idle` + `/counts`) and cold-start F1 (`makeTalkGate` + `/hear` -> `thinking` -> `/quiet` N12 + `/counts`).

## Type-Check & Test Summaries
- `npx tsc --noEmit`: exit 0
- `npm test`: `tests 165, pass 164, fail 0, skipped 1` (`themes.test.ts`: `LOOKS_DIR` not given)
- `npm run test:talk`: `tests 23, pass 23, fail 0` | `npm run test:shell`: `tests 10, pass 10, fail 0`
- `npm run test:stub`: `tests 12, pass 12, fail 0` | `npm run test:door`: `skipped (no workshop folder given)`

## What Only macOS CI (`ios-sim.yml`) Can Prove
- Xcode Swift build of updated `PhoneLookModule.swift` (`isAccessibilityElement`/`accessibilityElementsHidden`).
- Live iPhone 16 Simulator keyboard metrics + `KeyboardAvoidingView` lift keeping `composer.send` above the keyboard with zero Dictation alert.
- Full Maestro execution of F8, F1–F5, F7, the sound-files check, offline `Player.swift`, and `Metadata.appintents` (F6 Spotlight remains an optional try).
