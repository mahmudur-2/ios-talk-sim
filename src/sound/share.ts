// Shared exclusive arbiter over one single-listener Sound port (port.ts):
// - Attaches a single listener to `base` (honouring Sound.listen's one-slot contract).
// - Hands out independent Sound ports (voice talk, voice note) whose listen() slots never clobber each other.
// - Enforces mutual exclusion on native audio hardware: while one port holds open()..close(), another port's open()
//   is refused with why: 'busy' without touching base, and its mic/play/halt/close calls are ignored.
import type { Piece } from '../talk/talk-line.ts';
import type { Roads } from './roads.ts';
import type { Opened, Sound, SoundEvent } from './port.ts';

export function shareSound(base: Sound) {
  let holder: symbol | null = null;
  let opening: symbol | null = null;
  const canceledOpen = new Set<symbol>();
  const listeners = new Map<symbol, (e: SoundEvent) => void>();

  const unBase = base.listen((e) => {
    if (!holder) return;
    listeners.get(holder)?.(e);
  });

  function port(label = 'audio'): Sound {
    const id = Symbol(label);
    return {
      async open(hers?: boolean): Promise<Opened> {
        if (holder !== null && holder !== id) {
          return { ok: false, why: 'busy', detail: 'The microphone is already in use.' };
        }
        holder = id;
        opening = id;
        canceledOpen.delete(id);
        const r = await base.open(hers);
        if (opening === id) opening = null;
        if (canceledOpen.has(id) || holder !== id) {
          canceledOpen.delete(id);
          if (holder === id) holder = null;
          if (r.ok) base.close();
          return { ok: false, why: 'sound', detail: 'Audio closed while opening.' };
        }
        if (!r.ok) holder = null;
        return r;
      },
      close() {
        if (holder !== id) return;
        if (opening === id) {
          canceledOpen.add(id);
          return;
        }
        holder = null;
        base.close();
      },
      mic(on: boolean) {
        if (holder === id) base.mic(on);
      },
      play(p: Piece) {
        if (holder === id) base.play(p);
      },
      halt() {
        if (holder === id) base.halt();
      },
      roads(r: Roads | null) { base.roads?.(r); },          // also while nobody holds the sound: it is for the next talk
      volume(v: number) {
        if (holder === id) base.volume?.(v);
      },
      pause() {
        if (holder === id) base.pause?.();
      },
      resume() {
        if (holder === id) base.resume?.();
      },
      wake() {
        if (holder === id) base.wake?.();
      },
      awake(on: boolean) {
        if (holder === id) base.awake?.(on);
      },
      listen(fn: (e: SoundEvent) => void) {
        listeners.set(id, fn);
        return () => {
          if (listeners.get(id) === fn) listeners.delete(id);
        };
      },
    };
  }

  return {
    port,
    busy: () => holder !== null,
    close() {
      holder = null;
      opening = null;
      canceledOpen.clear();
      listeners.clear();
      unBase();
    },
  };
}
