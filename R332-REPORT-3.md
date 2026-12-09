# R332-REPORT-3: Audit Findings Fix Summary (not pushed)

## Blockers (commit `fe36622`)
- **Swift push access levels** (`modules/push/ios/PhonePushModule.swift`): **fixed** (`fe36622`); `PushNoticePayload` and `PushBridge` made `internal`, `PushState` and `state` nested `private`. Verified against Swift 5.9 access-control rules (no Swift compiler on Windows).
- **Shared sound port** (`src/sound/share.ts`, `src/shell/talk.ts`, `src/jobs/voice-note.ts`, `App.tsx`): **fixed** (`fe36622`); added exclusive `shareSound` arbiter, scoped `makeTalk` sound listener to open talks, and added mutual exclusion guards. Red->green: `src/jobs/jobs.test.ts` (2 tests).
- **Live turns & server IDs** (`src/talk/lines.ts`, `src/talk/door-stub.ts`, `src/shell/thread.ts`, `src/shell/talk.ts`): **fixed** (`fe36622`); adopts `lineId`/`hisLineId`/`herLineId`, clears live screen state and drops unmatched provisional turns on wipe, deduplicates reconnect history. Red->green: `src/shell/thread.test.ts` (unit + stub E2E).

## Majors (commit `6388d61`)
- **Media picker race** (`modules/media/ios/PhoneMediaModule.swift`): **fixed** (`6388d61`); all `PickerSession.done` reads/writes moved inside `DispatchQueue.main.async` (verified against Apple `NSItemProvider`/PhotosUI docs).
- **Toss WS-before-HTTP race** (`src/jobs/toss.ts`, `src/talk/needs.ts`, `src/talk/door-stub.ts`, `src/shell/talk.ts`): **fixed** (`6388d61`); matches WS `job` by client `key` or `id`, cancels retry, guards late HTTP reply from reverting `done`/`failed`, buffers early no-key results. Red->green: `src/jobs/jobs.test.ts`.
- **Unretryable job blocking retry** (`src/jobs/toss.ts`, `App.tsx`): **fixed** (`6388d61`); added `retryable` flag and `pickJobBanner()` preferring retryable failures over terminal `>8 MiB`/`413`/bad-address errors. Red->green: `src/jobs/jobs.test.ts`.
- **Settings save losing unaccepted jobs** (`src/jobs/toss.ts`, `App.tsx`): **fixed** (`6388d61`); persistent `TossQueue` + `updateDoor()` keeps unaccepted jobs and retries with updated credentials and same key. Red->green: `src/jobs/jobs.test.ts`.
- **Typed text loss & standalone lockout** (`src/shell/talk.ts`, `src/talk/talk-line.ts`, `App.tsx`): **fixed** (`6388d61`); retries standalone `pending` on `busy`/reconnect, restores via `onRestoreText` on timeout/cancel/error, and applies `PATIENCE_MS` + `line.cut()` to stopped standalone turns. Red->green: `src/shell/talk.test.ts`.
- **"Load earlier" scroll jump** (`src/shell/thread.ts`, `App.tsx`): **fixed** (`6388d61`); `shouldScrollToEnd()` skips prepend/wipe/ID-adopt and RN 0.88 `FlatList` sets `maintainVisibleContentPosition={{ minIndexForVisible: 0 }}`. Red->green: `src/shell/thread.test.ts`.
- **`parseNeed` validation** (`src/talk/needs.ts`): **fixed** (`6388d61`); validates every field used for all 6 `NeedFromHer` types and returns `null` without throwing. Red->green: `src/talk/needs.test.ts`.
- **Push unregister reliability** (`src/push/push.ts`, `src/shell/keychain.ts`, `App.tsx`): **fixed** (`6388d61`); device-only Keychain `pushKeychain` stores active + pending `DELETE`s, `PushController.update()` unregisters old door on address change, retries offline and across restarts. Red->green: `src/push/push.test.ts`.

## Minors (commit `7601727`)
- **Optional push module** (`modules/push/index.ts`, `src/push/phone.ts`): **fixed** (`7601727`); `requireOptionalNativeModule` + null fallback. Red->green: `src/push/phone.test.ts`.
- **Delegate & listeners idle while push OFF** (`modules/push/ios/PhonePushModule.swift`, `src/push/phone.ts`): **fixed** (`7601727`); native delegate/observers gated by `"phone-push-enabled"` (`false` by default) and JS `addListener` attached lazily on `listen()`. Red->green: `src/push/phone.test.ts` + Swift review.
- **Splash & first-frame stored theme** (`plugins/with-first-frame.js`, `modules/look/ios/PhoneLookModule.swift`, `src/look/store.ts`): **fixed where iOS allows** (`7601727`); first native frame and `setTheme` persist/read `phone-theme-home` so `.unspecified` matches JS `resolveMode()` and tint `window.backgroundColor`. **Not fixable on iOS**: `SplashScreen.storyboard` is rendered statically by SpringBoard before app code runs and cannot read `UserDefaults` (stays static Night Blue `FirstFrame` asset). Red->green: `src/look/look.test.ts`, `src/look/first-frame.test.ts`.
- **Toss fetch timeout, job wipe, reconnect gap** (`src/jobs/toss.ts`, `src/shell/thread.ts`, `src/shell/talk.ts`): **fixed** (`7601727`); added 30s `AbortController` fetch timeout (`TOSS_TIMEOUT_MS`), paired `job-*` removal in `applyWipe`, and `resetOnGap` on non-overlapping reconnect history. Red->green: `src/jobs/jobs.test.ts`, `src/shell/thread.test.ts`.

## Type-Check & Test Summaries
- `npx tsc --noEmit`: exit 0
- `npm test`: `tests 160, pass 159, fail 0, skipped 1` (`themes.test.ts`: `LOOKS_DIR` not given)
- `npm run test:talk`: `tests 23, pass 23, fail 0` | `npm run test:shell`: `tests 10, pass 10, fail 0`
- `npm run test:stub`: `tests 12, pass 12, fail 0` | `npm run test:door`: skipped (no workshop folder given)

## Still Needs macOS CI or Real iPhone
- **macOS CI (`ios-sim.yml`):** `xcodebuild` Swift compilation of `PhonePushModule.swift`, `PhoneMediaModule.swift`, `PhoneLookModule.swift`, and generated `AppDelegate.swift`, plus Simulator Maestro flows F1-F8.
- **Real iPhone:** `PHPickerViewController` screenshot picking/swipe-dismiss race, live APNs enable/disable/delegate-when-OFF, cold-start theme transition after `SplashScreen.storyboard`, `FlatList` `maintainVisibleContentPosition` feel on "Load earlier", and live voice-talk/voice-note audio handoff.
