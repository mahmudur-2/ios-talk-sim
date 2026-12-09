# R332-MAP: Companion iPhone App (baseline at `77ff37c`)

## Status of Owner Goals (1 to 4)

### 1. Voice + typing as one mind
- **Exists:** `src/talk/lines.ts` & `src/talk/talk-line.ts` (one WebSocket `/companion/voice`, `ae-voice`, CF-Access headers); `src/shell/talk.ts` (voice turns T1–T15, typing only while `talk === 'on'` & `listening`); `modules/sound/` & `src/sound/` (16 kHz mic + gapless 24 kHz PCM player); `modules/outside/` & `plugins/TalkIntent.swift` (App Shortcut "Talk"); `App.tsx` (one-turn view `voice.said`/`voice.words`, settings sheet, `src/shell/keychain.ts`).
- **App needs:** Allow standalone typing (`send()` while `talk === 'off'`) on the same `/companion/voice` line without opening the mic; scrollable multi-turn thread drawn from `history` (row 12) + `wipe`/`dropped` (row 13); `hello` abilities gating with always-shown `way-back` (row 9).
- **Server needs:** Row 12 (`history`), row 13 (`wipe`), row 9 (`hello`), and row 16 below.

### 2. Her messages and reminders reach the phone when closed (Push)
- **Exists:** Nothing (`app.json` has `UIBackgroundModes: ["audio"]` only; no native push module, no APNs token registration, no notification handler). `app-device.mjs` already copies `Entitlements` from the owner's `.mobileprovision` when signing with `zsign`.
- **App needs:** Local Expo module (`UserNotifications` + `ExpoAppDelegateSubscriber` for APNs hex device token & foreground/tap handling), token registration to `door.address` only behind an OFF-by-default setting, and tests.
- **Owner & server needs:** Paid Apple Developer Program ($99/yr), Push Notifications on real App ID, regenerated `.mobileprovision`, `.p8` APNs key kept outside git; server row 14 below.

### 3. His 8 themes and smooth feel
- **Exists:** `src/look/themes.ts` (all 8 themes: 36 light/dark colors, blur, motion, `colorsOf`); `plugins/with-first-frame.js` & `app.json` (`userInterfaceStyle: "automatic"`, zero-flash Night Blue launch/root); `src/time/eastern.ts` (12-hour Eastern helper).
- **App needs:** Theme picker in Settings + persistent theme store read before first JS paint; apply full theme tokens (surfaces, bubbles, glass blur, motion springs/timings, voice light, `eastern()` timestamps) across real thread/composer/settings screens (`App.tsx` uses only `FIRST_THEME` `page` and `ink` today).
- **Server needs:** None.

### 4. Hand her a job (voice note or screenshot) and get the result back
- **Exists:** Wire types & stub only (`src/talk/needs.ts`, `src/talk/door-stub.ts` behind `needs`: `POST /companion/toss` for `link`/`picture`/`ramble`/`text`, idempotent by `key`, base64 picture up to 8 MiB; plus `ask`/`yes`/`no`/`record` approval flow).
- **App needs:** Screenshot picker / iOS Share Extension & voice-note recorder posting to `/companion/toss` with retry queue; approval card (`ask`/`yes`/`no`); UI showing job status and returned result in her thread.
- **Server needs:** Row 11 (`POST /companion/toss`), row 10 (`ask`/`yes`/`no`/`record`), and row 15 below.

## New Needs from Her Server (continues `docs/NEEDS-FROM-SERVER-new.md`)

| # | What | Why | Contract line |
|---|---|---|---|
| 14 | **Push device registration & APNs delivery.** `POST /companion/push` and `DELETE /companion/push` with the same two service-token headers; JSON `{"platform":"ios","token":"<hex>"}`; `200 {"ok":true}` (idempotent per token), `400` bad/missing token, `403` without headers. Her server sends APNs HTTP/2 alerts directly to Apple (`api.sandbox.push.apple.com` or `api.push.apple.com`) using the owner's `.p8` key, Key ID, Team ID, and Bundle ID (`apns-topic`), never via Expo Push Service. | Messages and reminders must reach the iPhone when the app is closed while obeying `AGENTS.md` (no third-party push relay; app speaks only to her door). | "The door contract", new entries `POST/DELETE /companion/push` |
| 15 | **Job result back to the phone.** Link each accepted toss `id` (row 11: screenshot `picture` or voice note `ramble`) to her thread output and optional push notification (`{"type":"job","id","status":"done"\|"failed","lineId","summary"}` or equivalent line in `history` row 12). | Row 11 submits a job, but the contract has no way yet to tie a finished job's result back to what the owner handed her. | "Voice socket" / "The door contract", result of row 11 |
| 16 | **One-mind thread across voice and keyboard.** Turns on `/companion/voice` sent as `heard` with `ear:"keyboard"` (including turns started without `rate`) and turns sent as audio frames + `end` must write to and read from the same conversation/memory and appear in order in `history` (row 12). | Guarantees voice and typing are one mind regardless of whether the owner opens the microphone. | "Voice socket", `start` (without `rate`) and `heard` (`ear:"keyboard"`) |
