// The lines of her talk line (/companion/voice, her contract "Voice socket" and "The door contract"), as types, with its limits.
// Wire shapes only: no logic here.
import type { MicReport } from '../sound/roads.ts';

export const PROTOCOL = 'ae-voice';
export const MAX_FRAME = 64 * 1024;   // a frame of 64 KiB at most (a bigger one closes the socket, code 1009)
export const MAX_TEXT = 500;          // his words in one turn: she cuts the rest off ...
export const TAP_TEXT = 10_000;       // ... and in a turn that started with tap: true, here
export const PAUSE_MS = 320;          // a partial text only after 0.32 s with no new word

export type Mode = 'here' | 'tv';
export type Out = 'earbuds' | 'speaker' | 'room' | 'unknown';
export type Voice = 'his' | 'other' | 'unknown';
export type Word = { w: string; t0: number; t1: number; p: number };   // seconds from the start line; p: how sure the ear is (0 to 1)
export type HerState = 'listening' | 'thinking' | 'speaking' | 'idle';
export type ErrorCode = 'busy' | 'empty' | 'ears' | 'brain' | 'plan_limit' | 'voice';
export type Counts = { made: number; sent: number; played: number };

// his cut-in (cut-in.ts), only to a line that gave its numbers. at: the sentence that played when she went silent, and the ms of it
// that had played; none: she was between two sentences, or had said nothing yet
export type Where = { id: number; ms: number };
export type Cut = { voice: true; live: true; at?: Where };

// phone -> her
export type ToHer =
  | { type: 'start'; mode: Mode; timeZone: string; out: Out; rate?: number; tap?: boolean; voice?: boolean; live?: boolean }   // rate: the sample rate of his sound frames (16000);
                                                                               // tap: he ends this turn with his own hand, so she takes up to TAP_TEXT characters;
                                                                               // voice, live: the turn after his cut-in (cut-in.ts)
  | { type: 'heard'; text: string; final: boolean; ear: string; words?: Word[]; voice?: Voice }
  | { type: 'end' }                                                            // he is done; his sound frames stop
  | ({ type: 'stop'; played: number } & Partial<Cut>)                                           // his stop; played: her last sentence that his phone played (0: none).
                                                                               // A stop with no `played` is a line that dropped, to her: no done follows it
  | { type: 'played'; id: number }
  | ({ type: 'mic' } & MicReport)                                              // how his microphone runs: after a talk opens and after each change of it; only to a line that gave micRoads
  | { type: 'peek'; n: number; short: boolean; at?: Where };                               // what is this sound of his? One binary frame follows (cut-in.ts)

// her -> phone (each 'audio' line is followed by one binary frame of 16-bit mono PCM)
export type FromHer =
  | { type: 'state'; state: HerState; keep?: boolean }
  | { type: 'heard'; text: string; lineId?: string; cut?: { min?: number; words?: number }; upTo?: number; again?: boolean }   // cut: the end of his words that she did not get;
                                                                               // upTo: the ms of his sound of this turn that are in these words (what came after she has not read);
                                                                               // again: a noise made her drop her answer to these words, and she answers them now
  | { type: 'sentence'; id: number; text: string; filler: boolean; lineId?: string }
  | { type: 'audio'; id: number; seq: number; sampleRate: number }
  | ({ type: 'done'; costUsd?: number; model?: string; engine?: string; lineId?: string; hisLineId?: string; herLineId?: string; deepPending?: boolean } & Partial<Counts>)   // deepPending: she thinks on, and that answer comes later
  | ({ type: 'error'; code: ErrorCode; lineId?: string; hisLineId?: string; herLineId?: string } & Partial<Counts>);

const TYPES: readonly string[] = ['state', 'heard', 'sentence', 'audio', 'done', 'error'];
export function parseLine(data: string): FromHer | null {
  let j: unknown;
  try { j = JSON.parse(data); } catch { return null; }
  const type = typeof j === 'object' && j !== null ? (j as { type?: unknown }).type : null;
  return typeof type === 'string' && TYPES.includes(type) ? (j as FromHer) : null;
}
