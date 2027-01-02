// src/outside/phone.ts: the port of a press from outside (port.ts) made real over the native piece (modules/outside).
// - The native piece keeps one mark "a press came": the App Intent "Talk" (plugins/TalkIntent.swift) sets it and the piece
//   tells the running app with the event `press`. Its take() gives the mark and clears it.
// - This side makes each press act once: a press while a listener is there goes to the listener and clears the mark; a press
//   with no listener stays marked until take().
// - The other press ("Talk, phone locked") leaves the phone locked and the app behind. It is never kept: it acts in its moment, or the intent itself says why not.
// The app gives the native module (modules/outside/index.ts); the tests give a fake one.
import type { Outside } from './port.ts';

// the native piece as JavaScript sees it (modules/outside/ios/PhoneOutsideModule.swift)
export type NativeEvents = { press: () => void; blind: (e: { locked?: boolean }) => void };
export type Native = {
  take(): boolean;   // the mark "a press came", cleared by reading it
  heeds?(yes: boolean): void;
  addListener<K extends keyof NativeEvents>(name: K, listener: NativeEvents[K]): { remove(): void };
};

export function makePhoneOutside(native: Native): Outside {
  let on: Parameters<Outside['listen']>[0] | null = null;
  native.addListener('press', () => { if (on && native.take()) on(); });
  native.addListener('blind', (e) => on?.({ locked: e.locked !== false, sure: true }));
  return {
    take: () => native.take(),
    heeds: (yes) => native.heeds?.(yes),
    listen(fn) {
      on = fn;
      return () => { if (on === fn) on = null; };
    },
  };
}
