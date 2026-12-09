# R332-REPORT-2: Next Three Slices Summary

## Commits & Work Done (on `lane/app-now`, not pushed)
- **0 (`7e8709b`) Apple guide fix** — Rewrote `R332-APPLE-STEP.md` starting directly from signing into the owner's existing paid Apple Developer account (removed all buy/join/enroll text), keeping 7 non-coder click steps with expected results and failure remedies.
- **1 (`a5cf79a`) One thread (goal 1)** — Added `src/shell/thread.ts`, wired `NeedFromHer`/`NeedToHer` in `src/talk/needs.ts`, `src/talk/talk-line.ts`, and `src/shell/talk.ts`, added `POST /companion/way-back` and live-turn history recording to `src/talk/door-stub.ts` behind `needs`, and built a scrollable unified `FlatList` thread in `App.tsx` combining typed and spoken turns, `history` pagination (row 12), live/offline `wipe`+`dropped` (row 13, guard (b)), always-shown hold-to-trigger `way-back` (row 9, guard (a)), and 12-hour Eastern timestamps (`src/time/eastern.ts`). Tests added: 7 (`src/shell/thread.test.ts` 6, `src/talk/needs.test.ts` 1).
- **2 (`8556b03`) Themes & smooth feel (goal 3)** — Added native `modules/look` (`PhoneLookModule` synchronous `UserDefaults` theme store + `PhoneGlassView` `UIVisualEffectView`), updated `plugins/with-first-frame.js` to apply saved theme hexes on `rootView` before JS paint, added `src/look/store.ts`, `src/look/motion.ts`, and `src/ui/` (`GlassSurface`, `MotionButton`, `VoiceLight`, `ThemeSwitcher`, `useReduceMotion`, `animate`). Preserved all 8 themes' order/names, used zero invented colours, and honoured reduce-motion everywhere. Tests added: 6 (`src/look/look.test.ts` including zero-invented-colours audit & Expo autolinking, plus 2 assertions in `src/look/first-frame.test.ts`).
- **3 (`a505e0f`) Hand her a job (goal 4)** — Added native `modules/media` (`PhoneMediaModule` using Apple `PHPickerViewController` `.screenshots`, zero disk writes/no photo permission needed), in-memory WAV `src/jobs/voice-note.ts` reusing `Sound` + `wav()`, pure TS `src/jobs/base64.ts`, `src/jobs/media.ts`, idempotent-retry `src/jobs/toss.ts` (`POST /companion/toss`, row 11), `src/jobs/approval.ts` + `src/ui/ApprovalCard.tsx` (row 10 `ask`/`yes`/`no`/`record`), and row 15 `job` result display in the thread (`GET /job` behind `needs` in `door-stub.ts`, plus close-frame race fix). Tests added: 8 (`src/jobs/jobs.test.ts` 7, `src/talk/needs.test.ts` 1).

## Type-Check & Test Summaries
- `npx tsc --noEmit` — exit 0
- `npm test` — `tests 146, suites 0, pass 145, fail 0, cancelled 0, skipped 1` (`themes.test.ts`: `LOOKS_DIR` not given)
- `npm run test:talk` — `tests 23, suites 0, pass 23, fail 0, skipped 0`
- `npm run test:shell` — `tests 10, suites 0, pass 10, fail 0, skipped 0`
- `npm run test:stub` — `tests 12, suites 0, pass 12, fail 0, skipped 0`
- `npm run test:door` — `door check: skipped (no workshop folder given)`

## Needs Real iPhone, macOS, or Her Server to Verify
- **macOS / Simulator (`.github/workflows/ios-sim.yml`):** Xcode/Swift compilation of `modules/look`, `modules/media`, `modules/push`, and `with-first-frame.js`, plus Maestro flows F1–F8 on iOS Simulator.
- **Real iPhone:** Cold-start zero-flash in non-default themes (light/dark), `UIVisualEffectView` glass + Reduce Transparency/Reduce Motion feel, `PHPickerViewController` screenshot picking, live voice-note mic capture, and live APNs push delivery after owner completes `R332-APPLE-STEP.md`.
- **Her server:** Implementing rows 9–16 (`hello`, `/companion/way-back`, `ask`/`yes`/`no`/`record`, `/companion/toss`, `history`, `wipe`/`dropped`, `/companion/push`, `job` results, one-mind keyboard/voice turns) and running `npm run test:door` against her real server code.

## Next Three Slices Recommended
1. **iOS Share Extension + Offline Toss Outbox:** native iOS Share Extension (`App Group` handoff) so screenshots, links, and text can be tossed to `/companion/toss` from Safari/Photos without opening the app first, with encrypted retry queue for unsent items only (honouring guard (b)).
2. **Face ID / Biometric Gate on Sensitive Approvals + Deeper Control:** wire Apple `LocalAuthentication` (`LAContext`) for `how: "faceid"` on sensitive `ask` cards (row 10) and expose `hello`-gated controls (e.g. `deeper`, TV mode) behind `canShow()`.
3. **Simulator E2E Flows (F9–F11) & Offline/Reconnect Hardening:** add Maestro flows against `door-stub.ts` started with `step needs` covering thread history/wipe, theme switch across relaunch, and approval/job-result flows, plus `ios-sim.yml` Swift build verification.
