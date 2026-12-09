// src/sound/port.ts: the one door between the talk and the phone's sound. Types only.
import type { Out } from '../talk/lines.ts';
import type { Piece } from '../talk/talk-line.ts';

export type SoundEvent =
  | { type: 'frame'; pcm: ArrayBuffer }                                       // 20 ms of his sound: 640 bytes, 16 kHz, 16 bit, mono, little-endian; only while the mic is on
  | { type: 'ended'; turn: number; id: number; seq: number }                  // this piece has played to its end
  | { type: 'dropped'; turn: number; id: number; seq: number; why: string }   // this piece could not be played; it gets no `ended`
  | { type: 'out'; out: Out; lost: boolean }                                  // the way out changed; lost: the earbuds went away
  | { type: 'taken' };                                                        // a call or another app took the sound
export type Opened = { ok: true; out: Out } | { ok: false; why: 'microphone' | 'sound' | 'busy'; detail: string };
export type Sound = {
  open(): Promise<Opened>;                          // a talk opens: the session and the engine on. Called only while the app is in front
  close(): void;                                    // the talk closes: frames off, queue empty, engine off, session given back. Safe to call twice
  mic(on: boolean): void;                           // frames come while on; the engine runs for the whole talk either way
  play(p: Piece): void;                             // behind the pieces that wait; a piece that follows another joins it with no gap
  halt(): void;                                     // silence at once; the queue is emptied; nothing halted gets `ended`
  listen(on: (e: SoundEvent) => void): () => void;  // one listener; the function given back removes it
};
