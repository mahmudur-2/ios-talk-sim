// src/outside/phone.ts: the port of a press from outside (port.ts) made real over the native piece (modules/outside).
// - The native piece keeps one mark "a press came": the App Intent "Talk" (plugins/TalkIntent.swift) sets it and the piece
//   tells the running app with the event `press`. Its take() gives the mark and clears it.
// - This side makes each press act once: a press while a listener is there goes to the listener and clears the mark; a press
//   with no listener stays marked until take().
// The app gives the native module (modules/outside/index.ts); the tests give a fake one.
import type { Outside } from './port.ts';

// the native piece as JavaScript sees it (modules/outside/ios/PhoneOutsideModule.swift)
export type NativeEvents = { press: () => void };
export type Native = {
  take(): boolean;   // the mark "a press came", cleared by reading it
  addListener<K extends keyof NativeEvents>(name: K, listener: NativeEvents[K]): { remove(): void };
};

export function makePhoneOutside(native: Native): Outside {
  let on: (() => void) | null = null;
  native.addListener('press', () => { if (on && native.take()) on(); });
  return {
    take: () => native.take(),
    listen(fn) {
      on = fn;
      return () => { if (on === fn) on = null; };
    },
  };
}
