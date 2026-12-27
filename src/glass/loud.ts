// How loud he and she are, for her light. A thin coat round the phone's sound: every call goes through unchanged, and on the way the coat
// notes the loudness of his frames and of the piece of hers that plays now. The talk and the sound know nothing of it.
import type { Sound, SoundEvent } from '../sound/port.ts';
import type { Piece } from '../talk/talk-line.ts';

export const STEP_MS = 20;
export type HerVoice = { piece: string; loud: number[] } | null;     // loud: 0 to 1, for each 20 ms of the piece
// the loudness of 16-bit sound, from a whisper (0) to a strong voice (1)
export function loudness(pcm: ArrayBuffer, sampleRate: number): number[] {
  const s = new Int16Array(pcm, 0, pcm.byteLength >> 1), n = Math.max(1, Math.round((sampleRate * STEP_MS) / 1000)), out: number[] = [];
  for (let i = 0; i < s.length; i += n) {
    let sum = 0, k = 0;
    for (; k < n && i + k < s.length; k++) sum += s[i + k] ** 2;
    out.push(Math.min(1, Math.max(0, (20 * Math.log10(Math.sqrt(sum / k) / 32768 + 1e-6) + 50) / 32)));   // -50 dB to -18 dB
  }
  return out;
}
export function coat(sound: Sound, on: { his: (level: number) => void; hers: (v: HerVoice) => void }): Sound {
  let queue: Piece[] = [];
  const name = (p: { turn: number; id: number; seq: number }) => `${p.turn}.${p.id}.${p.seq}`;
  const next = () => on.hers(queue[0] ? { piece: name(queue[0]), loud: loudness(queue[0].pcm, queue[0].sampleRate) } : null);
  const quiet = () => { const played = queue.length > 0; queue = []; if (played) next(); };
  return {
    ...sound,
    play: (p) => { queue.push(p); if (queue.length === 1) next(); sound.play(p); },
    halt: () => { quiet(); sound.halt(); },
    close: () => { quiet(); on.his(0); sound.close(); },
    mic: (open) => { if (!open) on.his(0); sound.mic(open); },
    listen: (hear) => sound.listen((e: SoundEvent) => {
      if (e.type === 'frame') on.his(loudness(e.pcm, 16_000)[0] ?? 0);
      if ((e.type === 'ended' || e.type === 'dropped') && queue.some((p) => name(p) === name(e))) { const first = name(queue[0]) === name(e); queue = queue.filter((p) => name(p) !== name(e)); if (first) next(); }
      hear(e);
    }),
  };
}
