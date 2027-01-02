// The app renews its own screens: when it asks her server for a newer program, and what he reads of it in the app's settings. What is taken, which one runs and the way back are
// the native part's alone (modules/renew): only what is signed on his PC, only at a fresh start, and back by itself when it does not stand.
// It asks while he has the app before him and no talk is open, so nothing of it runs beside her voice: once soon after he opened it, and every half an hour.
import type { Door } from '../shell/shell.ts';
import { realClock } from '../talk/talk-line.ts';
import type { Clock } from '../talk/talk-line.ts';

// id, says, since (ms): of the program that came and runs now; without an id it is the one of the install. next: a newer one is here and begins at the next fresh start
export type Facts = { on: boolean; fits: string; id?: string; says?: string; since?: number; next?: string };
export type Native = { facts(): Facts; well(): void; turn(on: boolean): void; look(door: string, keys: Record<string, string>): Promise<string> };

export const SHOWN_MS = 2_000, FIRST_MS = 6_000, EVERY_MS = 30 * 60_000, AGAIN_MS = 60_000;      // AGAIN_MS: a talk was open, or the door is not read yet
export type Renews = { facts: () => Facts | null; turn: (on: boolean) => void; watch: (f: () => void) => () => void; front: (on: boolean) => void };

// door: the way to her, null while there is none; talks: a talk is open
export function makeRenew(native: Native | null, o: { door: () => Door | null; talks: () => boolean; clock?: Clock }): Renews {
  const clock = o.clock ?? realClock, all = new Set<() => void>(), tell = () => all.forEach((f) => f());
  let off: (() => void) | null = null, shown = false, stood = false;
  const again = (ms: number) => { off?.(); off = clock(ms, () => void look()); };
  async function look() {
    const door = o.door();
    if (!native || !native.facts().on) return;
    if (!door || o.talks()) return again(AGAIN_MS);
    again(EVERY_MS);
    await native.look(door.address.replace(/\/+$/, ''), { 'CF-Access-Client-Id': door.clientId, 'CF-Access-Client-Secret': door.clientSecret }).catch(() => 'away');
    tell();
  }
  return {
    facts: () => native?.facts() ?? null,
    turn: (on) => { native?.turn(on); tell(); if (on) again(FIRST_MS); },
    watch: (f) => { all.add(f); return () => { all.delete(f); }; },
    // he has the app before him, or not any more. The first time its first screen is there: it stands after two seconds on the glass, or when he leaves before that. Who starts a talk and locks
    // his phone at once has seen it, and a start that did not count would throw a good one out the next time
    front: (on) => {
      off?.(); off = null;
      if (!native) return;
      const stands = () => { stood = true; native.well(); tell(); };
      if (!on) { if (shown && !stood) stands(); return; }
      shown = true;
      if (stood) again(FIRST_MS);
      else off = clock(SHOWN_MS, () => { stands(); again(FIRST_MS - SHOWN_MS); });
    },
  };
}
