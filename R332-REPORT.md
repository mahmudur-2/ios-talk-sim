# R332-REPORT: First Pass Summary

## Work Done (by commit on `lane/app-now`, not pushed)
- **A (`a5a9933`)** — Added `R332-MAP.md` (31 lines): mapped goals 1–4 against existing files, listed remaining app work, and added new server contract needs rows 14–16 (`POST/DELETE /companion/push`, job result back to the phone, and one-mind guarantee across voice/keyboard).
- **B (`ec129f4`)** — Added `R332-APPLE-STEP.md` (verified against Apple Developer docs and Expo `~58.1.0` / RN `0.88.1`: free Apple account cannot do push, $99 USD/yr Apple Developer Program required, Push Notifications capability + regenerated `.mobileprovision`, `.p8` APNs key stored outside git, 7 non-coder click steps with expected results and troubleshooting). Added native local Expo module `modules/push` (`PhonePushModule` + `PhonePushSubscriber` via `ExpoAppDelegateSubscriber`, zero new npm packages, no cloud/Expo push relay), `src/push/` behind an OFF-by-default Settings switch (`settings.push`), `POST/DELETE /companion/push` in `door-stub.ts` behind `needs`, `aps-environment` preservation test in `src/app-device.test.ts`, and 11 new push/stub tests.
- **C (`ef4de69`)** — Checked typing vs voice: inside an active talk both already used `/companion/voice`, but typing outside a voice talk was blocked (`send()` returned `false`). Updated `src/shell/talk.ts` so standalone `send()` runs a silent turn on the same `/companion/voice` socket without opening the mic, with unit + end-to-end `door-stub.ts` one-mind tests in `src/shell/talk.test.ts`.
- **D (this commit + above)** — Committed parts A, B, C, and this report separately with neutral `app-spike` identity and UTC dates; no push; no new packages added; scanned all tracked files and commit diffs (0 secret/path/mail hits).

## Type-Check & Test Summaries
- `npx tsc --noEmit` — exit 0
- `npm test` — `tests 125, suites 0, pass 124, fail 0, cancelled 0, skipped 1` (`themes.test.ts`: `LOOKS_DIR` not given)
- `npm run test:talk` — `tests 23, suites 0, pass 23, fail 0, skipped 0`
- `npm run test:shell` — `tests 10, suites 0, pass 10, fail 0, skipped 0`
- `npm run test:stub` — `tests 12, suites 0, pass 12, fail 0, skipped 0`
- `npm run test:door` — `door check: skipped (no workshop folder given)`

## Not Verified Here
- Xcode/Swift compilation of `modules/push/ios/PhonePushModule.swift` and Maestro simulator flows F1–F8 (need macOS / `.github/workflows/ios-sim.yml`).
- Real iPhone APNs permission prompt, live APNs device token delivery, closed-app push delivery, and real server endpoints (need owner's Apple step, real iPhone, and her server repo).
- `themes.test.ts` looks comparison and `test:door` against her real server code (both live outside this folder).

## Next Three Slices (in order)
1. **Multi-turn thread + history/wipe (goal 1):** wire `history` (row 12), `wipe`/`dropped` (row 13), and `hello`/always-shown `way-back` (row 9) into a scrollable thread combining typed and spoken turns with `eastern()` timestamps.
2. **Themes & smooth feel (goal 3):** add theme switcher for all 8 themes in `src/look/themes.ts` with synchronous theme storage, apply full palette/glass/motion tokens across thread, voice light, composer, and settings sheet.
3. **Hand off jobs & results (goal 4):** wire screenshot picker + voice-note capture to `POST /companion/toss` (row 11) with idempotent retry, approval card (`ask`/`yes`/`no`, row 10), and job-result display (row 15).
