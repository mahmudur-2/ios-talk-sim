// src/sound/port.ts: the one door between the talk and the phone's sound. Types only.
import type { Out } from '../talk/lines.ts';
import type { Piece } from '../talk/talk-line.ts';
import type { MicReport, Roads } from './roads.ts';

export type SoundEvent =
  | { type: 'frame'; pcm: ArrayBuffer }                                       // 20 ms of his sound: 640 bytes, 16 kHz, 16 bit, mono, little-endian; only while the mic is on
  | { type: 'ended'; turn: number; id: number; seq: number }                  // this piece has played to its end
  | { type: 'dropped'; turn: number; id: number; seq: number; why: string }   // this piece could not be played; it gets no `ended`
  | { type: 'out'; out: Out; lost: boolean }                                  // the way out changed; lost: the earbuds went away. Her voice goes on by itself either way
  | { type: 'mic'; report: MicReport }                                        // the microphone runs another way now (roads.ts); the first report comes with open()
  | { type: 'away'; on: boolean }                                             // something else has the sound for a moment (a call that rings, Siri, an alarm); false: it is back, and she goes on where she was
  | { type: 'taken' };                                                        // a call or another app took the sound for good
// clean: Apple's voice processing runs, so the microphone does not hear her own voice from the loudspeaker
export type Opened = { ok: true; out: Out; clean?: boolean; mic?: MicReport } | { ok: false; why: 'microphone' | 'sound' | 'busy'; detail: string };
export type Sound = {
  open(hers?: boolean): Promise<Opened>;            // a talk opens: the session and the engine on. Called only while the app is in front. hers: a talk with her, on her roads
  roads?(r: Roads | null): void;                    // her line's word on the roads of his microphone (null: she gave none)
  close(): void;                                    // the talk closes: frames off, queue empty, engine off, session given back. Safe to call twice
  mic(on: boolean): void;                           // frames come while on; the engine runs for the whole talk either way
  play(p: Piece): void;                             // behind the pieces that wait; a piece that follows another joins it with no gap
  halt(): void;                                     // silence at once; the queue is emptied; nothing halted gets `ended`
  volume?(v: number): void;                         // her voice, 0 to 1; it stays until the next call
  pause?(): void;                                   // her voice stops where it is; pieces given now wait too. halt() ends the pause
  resume?(): void;                                  // on from there; nothing when it was not paused
  wake?(): void;                                    // the app is in front again: a sound that something else took (away) may be free, and its end may never have been told
  awake?(on: boolean): void;                        // true: the phone's screen does not lock by itself; false: as he set it. close() gives false too
  listen(on: (e: SoundEvent) => void): () => void;  // one listener; the function given back removes it
};
