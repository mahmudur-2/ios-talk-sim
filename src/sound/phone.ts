// src/sound/phone.ts: the port of the phone's sound (port.ts) made real over the native piece (modules/sound).
// - The native piece owns Apple's sound: the session (play and record, voice processing, the loudspeaker or the earbuds), the
//   engine from open() to close(), the player (pieces in a row; `ended` when a piece has played back to its end) and Apple's
//   notices (`taken`, `out`).
// - This side keeps the port's promises that a native event already on its way could break: his sound goes on only in frames of
//   640 bytes and only while the mic is on; a piece that was halted, or given before a close, never gets `ended` or `dropped`.
// The app gives the native module (modules/sound/index.ts); the tests give a fake one.
import type { Out } from '../talk/lines.ts';
import type { Piece } from '../talk/talk-line.ts';
import type { Opened, Sound, SoundEvent } from './port.ts';

export const FRAME_BYTES = 640;   // 20 ms of his sound: 16 kHz, 16 bit, mono

type Key = { turn: number; id: number; seq: number };
// the native piece as JavaScript sees it (modules/sound/ios/PhoneSoundModule.swift)
export type NativeEvents = {
  frame: (e: { pcm: Uint8Array }) => void;   // his sound as it comes: 16 kHz, 16 bit, mono, little-endian, any length
  ended: (e: Key) => void;
  dropped: (e: Key & { why: string }) => void;
  out: (e: { out: Out; lost: boolean }) => void;
  taken: () => void;
};
export type Native = {
  open(): Promise<Opened>;
  close(): void;
  mic(on: boolean): void;
  play(turn: number, id: number, seq: number, sampleRate: number, pcm: Uint8Array): void;
  halt(): void;
  volume(v: number): void;
  pause(): void;
  resume(): void;
  awake?(on: boolean): void;   // an older native part has none
  addListener<K extends keyof NativeEvents>(name: K, listener: NativeEvents[K]): { remove(): void };
};

export function makePhoneSound(native: Native): Sound {
  let on: ((e: SoundEvent) => void) | null = null;
  let micOn = false, rest = new Uint8Array(0);   // rest: his sound that does not fill a frame yet
  let waiting: string[] = [];   // the pieces given to the native player that have not ended, been dropped or been halted
  const name = (k: Key) => `${k.turn}/${k.id}/${k.seq}`;
  const tell = (e: SoundEvent) => on?.(e);
  const settle = (k: Key) => {
    const i = waiting.indexOf(name(k));
    if (i >= 0) waiting.splice(i, 1);
    return i >= 0;
  };
  const reset = () => { micOn = false; rest = new Uint8Array(0); waiting = []; };

  native.addListener('frame', ({ pcm }) => {
    if (!micOn) return;
    const all = new Uint8Array(rest.length + pcm.length);
    all.set(rest);
    all.set(pcm, rest.length);
    rest = all;
    while (micOn && rest.length >= FRAME_BYTES) {
      const frame = rest.slice(0, FRAME_BYTES);
      rest = rest.slice(FRAME_BYTES);
      tell({ type: 'frame', pcm: frame.buffer });
    }
  });
  native.addListener('ended', (k) => { if (settle(k)) tell({ type: 'ended', turn: k.turn, id: k.id, seq: k.seq }); });
  native.addListener('dropped', (k) => { if (settle(k)) tell({ type: 'dropped', turn: k.turn, id: k.id, seq: k.seq, why: k.why }); });
  native.addListener('out', (e) => tell({ type: 'out', out: e.out, lost: e.lost }));
  native.addListener('taken', () => tell({ type: 'taken' }));

  return {
    async open() {
      reset();
      try { return await native.open(); }
      catch (e) { return { ok: false, why: 'sound', detail: e instanceof Error ? e.message : String(e) }; }
    },
    close() { reset(); native.close(); },
    mic(m) {
      micOn = m;
      if (!m) rest = new Uint8Array(0);
      native.mic(m);
    },
    play(p: Piece) {
      waiting.push(name(p));
      try { native.play(p.turn, p.id, p.seq, p.sampleRate, new Uint8Array(p.pcm)); }
      catch (e) { if (settle(p)) tell({ type: 'dropped', turn: p.turn, id: p.id, seq: p.seq, why: e instanceof Error ? e.message : String(e) }); }
    },
    halt() { waiting = []; native.halt(); },
    volume(v) { native.volume(v); },
    pause() { native.pause(); },
    resume() { native.resume(); },
    awake(on) { native.awake?.(on); },
    listen(fn) {
      on = fn;
      return () => { if (on === fn) on = null; };
    },
  };
}
