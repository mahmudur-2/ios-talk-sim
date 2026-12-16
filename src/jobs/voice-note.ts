// Voice-note capture (slice 3, goal 4): records 16 kHz 16-bit mono PCM strictly in memory using the existing
// Sound port (modules/sound), wraps in a WAV header (src/shell/shell.ts wav()), and base64-encodes for
// POST /companion/toss (kind: 'ramble'). Writes ZERO files to disk.
import { wav } from '../shell/shell.ts';
import type { Sound } from '../sound/port.ts';
import { bytesToBase64 } from './base64.ts';

export const NOTE_SAMPLE_RATE = 16_000;
export const NOTE_MAX_PCM_BYTES = 4 * 1024 * 1024;   // ~131 s at 16 kHz mono; ~5.4 MiB base64 WAV, safely under 8 MiB

export type VoiceNoteState = {
  status: 'idle' | 'opening' | 'recording' | 'error';
  bytes: number;
  durationMs: number;
  detail: string;
};

export const FIRST_VOICE_NOTE: VoiceNoteState = { status: 'idle', bytes: 0, durationMs: 0, detail: '' };

export type VoiceNoteResult =
  | { ok: true; base64: string; bytes: number; durationMs: number }
  | { ok: false; detail: string };

export function makeVoiceNote(o: {
  sound: Sound;
  canStart?: () => boolean;
  maxPcmBytes?: number;
  show: (s: VoiceNoteState) => void;
}) {
  const maxBytes = o.maxPcmBytes ?? NOTE_MAX_PCM_BYTES;
  let status: VoiceNoteState['status'] = 'idle';
  let chunks: Uint8Array[] = [];
  let totalBytes = 0;
  let seq = 0;
  let unlisten: (() => void) | null = null;
  let shut = false;

  const durationOf = (bytes: number) => Math.round((bytes / (NOTE_SAMPLE_RATE * 2)) * 1000);
  const draw = (nextStatus: VoiceNoteState['status'], detail = '') => {
    status = nextStatus;
    if (!shut) o.show({ status, bytes: totalBytes, durationMs: durationOf(totalBytes), detail });
  };
  const cleanup = (closeSound: boolean) => {
    const mine = unlisten !== null;   // the sound of a full note is given back already
    unlisten?.();
    unlisten = null;
    if (closeSound && mine) {
      o.sound.mic(false);
      o.sound.close();
    }
  };

  return {
    async start(): Promise<boolean> {
      if (status === 'opening' || status === 'recording') return false;
      if (o.canStart && !o.canStart()) {
        draw('error', 'End the live voice talk before recording a voice note.');
        return false;
      }
      chunks = [];
      totalBytes = 0;
      const run = ++seq;
      draw('opening');
      const r = await o.sound.open();
      if (shut || run !== seq) {
        if (r.ok) o.sound.close();
        return false;
      }
      if (!r.ok) {
        draw(
          'error',
          r.why === 'microphone'
            ? "The microphone is off for this app. Turn it on in the iPhone's Settings."
            : r.why === 'busy'
              ? 'End the live voice talk before recording a voice note.'
              : 'Could not start the microphone.',
        );
        return false;
      }
      unlisten = o.sound.listen((e) => {
        if (status !== 'recording') return;
        if (e.type === 'frame') {
          if (totalBytes + e.pcm.byteLength > maxBytes) {
            cleanup(true);                                      // the microphone goes off; what he said is kept for Send
            return draw('recording', 'The note is full. Press Send note, or Cancel.');
          }
          const second = Math.floor(durationOf(totalBytes) / 1000);
          chunks.push(new Uint8Array(e.pcm));
          totalBytes += e.pcm.byteLength;
          if (Math.floor(durationOf(totalBytes) / 1000) !== second) draw('recording');   // the screen shows seconds: one draw a second, not one a frame
        } else if (e.type === 'taken') {
          cleanup(true);
          chunks = [];
          totalBytes = 0;
          draw('error', 'A call or another app took the microphone.');
        } else if (e.type === 'out' && e.lost) {
          cleanup(true);
          chunks = [];
          totalBytes = 0;
          draw('error', 'Your earbuds went away during the voice note.');
        }
      });
      o.sound.mic(true);
      draw('recording');
      return true;
    },

    stop(): VoiceNoteResult {
      if (status !== 'recording') return { ok: false, detail: 'No voice note is recording.' };
      cleanup(true);
      if (totalBytes === 0) {
        chunks = [];
        draw('error', 'No audio was captured. Try speaking a bit longer.');
        return { ok: false, detail: 'No audio was captured. Try speaking a bit longer.' };
      }
      const pcm = new Uint8Array(totalBytes);
      let offset = 0;
      for (const chunk of chunks) {
        pcm.set(chunk, offset);
        offset += chunk.byteLength;
      }
      chunks = [];
      const wavBytes = wav(pcm.buffer, NOTE_SAMPLE_RATE);
      const durationMs = durationOf(totalBytes);
      totalBytes = 0;
      draw('idle');
      return {
        ok: true,
        base64: bytesToBase64(wavBytes),
        bytes: wavBytes.byteLength,
        durationMs,
      };
    },

    cancel() {
      seq++;
      const active = status === 'recording';
      cleanup(active);
      chunks = [];
      totalBytes = 0;
      draw('idle');
    },

    isActive: () => status === 'opening' || status === 'recording',

    close() {
      shut = true;
      seq++;
      const active = status === 'recording';
      cleanup(active);
      chunks = [];
      totalBytes = 0;
    },
  };
}

export type VoiceNoteRecorder = ReturnType<typeof makeVoiceNote>;
