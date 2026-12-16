// The shell's logic that is not drawing (App.tsx draws it): the screen for each line of her talk, and her sound pieces, played
// one after another. Pure TypeScript, no screen, no sound: the app gives the player, the tests give a fake one.
// - The turn of the ear "keyboard": talk = start (her listening), send = his typed line as the final, stop = he interrupts her.
// - Her state on the screen is her state line, except after her idle while her sound still plays on the phone: speaking.
// - The player says which piece has played to its end; the core (talk-line.ts played) sends one `played` a sentence from that,
//   never for a piece it dropped. An end of a piece that is not the one now playing does nothing.
import type { HerState } from '../talk/lines.ts';
import { makeTalkLine } from '../talk/talk-line.ts';
import type { Connect, Piece, TalkEvent } from '../talk/talk-line.ts';

export type Door = { address: string; clientId: string; clientSecret: string; push?: boolean };
export type Screen = { line: 'open' | 'closed'; state: HerState; his: string; her: string[] };
export type Player = { start: (p: Piece) => void; halt: () => void };   // start: play this piece now; halt: stop at once
export const FIRST: Screen = { line: 'closed', state: 'idle', his: '', her: [] };

// her door is https; plain http only for the phone itself (the stub on the test runner): 127.0.0.1 or localhost
export function addressOk(a: string): boolean {
  const m = /^(?:https:\/\/[a-z\d-]+(?:\.[a-z\d-]+)*|http:\/\/(?:127\.0\.0\.1|localhost))(?::(\d{1,5}))?\/?$/i.exec(a);
  return !!m && (m[1] === undefined || (Number(m[1]) > 0 && Number(m[1]) <= 65_535));
}

// what he typed or pasted -> a door: no spaces, quotes or invisible signs; https:// when no scheme is there; no path behind the
// host; the two parts of the key also when they come as whole header lines ("CF-Access-Client-Id: ...")
export function tidyDoor(d: Partial<Door>): Door {
  const bare = (s = '') => s.replace(/[\s\u200b-\u200f\u2060\ufeff"'`\u2018\u2019\u201c\u201d]+/g, '');
  const part = (name: string, own = '') => {
    const all = [d.clientId, d.clientSecret].join('\n'), line = new RegExp(`CF-Access-Client-${name}["']?\\s*[:=]\\s*["']?([^\\s"',]+)`, 'i').exec(all);
    return line ? line[1] : bare(own);
  };
  let address = bare(d.address);
  if (address && !/^[a-z]+:\/\//i.test(address)) address = `https://${address}`;
  address = address.replace(/^(https?:\/\/[^/?#]+).*$/i, (_, host: string) => host.toLowerCase());
  return { address, clientId: part('Id', d.clientId), clientSecret: part('Secret', d.clientSecret), ...(d.push ? { push: true } : {}) };
}

// her line -> what the screen shows (her state as her line says it); a new turn (her listening) clears his line and hers
export function step(s: Screen, e: TalkEvent): Screen {
  if (e.type === 'open') return { ...s, line: 'open' };
  if (e.type === 'closed') return { ...s, line: 'closed', state: 'idle' };
  if (e.type === 'state') return e.state === 'listening' ? { ...s, state: e.state, his: '', her: [] } : { ...s, state: e.state };
  if (e.type === 'heard') return { ...s, his: e.text };
  if (e.type === 'sentence') return { ...s, her: [...s.her, e.text] };
  return s;
}

// one piece of her sound (16-bit mono PCM) as a WAV file for the phone's player
export function wav(pcm: ArrayBuffer, sampleRate: number): Uint8Array {
  const out = new Uint8Array(44 + pcm.byteLength), d = new DataView(out.buffer);
  const tag = (at: number, t: string) => { for (let i = 0; i < 4; i++) out[at + i] = t.charCodeAt(i); };
  tag(0, 'RIFF'); d.setUint32(4, 36 + pcm.byteLength, true); tag(8, 'WAVE');
  tag(12, 'fmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true);   // PCM, mono
  d.setUint32(24, sampleRate, true); d.setUint32(28, 2 * sampleRate, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true);
  tag(36, 'data'); d.setUint32(40, pcm.byteLength, true);
  out.set(new Uint8Array(pcm), 44);
  return out;
}

export function makeShell(o: { door: Door; connect: Connect; player: Player; show: (s: Screen) => void }) {
  let screen = FIRST, queue: Piece[] = [], shut = false;
  const draw = () => { if (!shut) o.show({ ...screen, state: screen.state === 'idle' && queue.length ? 'speaking' : screen.state }); };
  const clear = () => { if (queue.length) { queue = []; o.player.halt(); } };
  const line = makeTalkLine({ ...o.door, connect: o.connect, on: (e) => {
    if (e.type === 'sound' && queue.push(e) === 1) o.player.start(e);
    if (e.type === 'closed') clear();
    screen = step(screen, e);
    draw();
  } });
  line.open();
  return {
    // false: the line is not open, or a turn runs (nothing changes); when the start went out, her sound of the turn before stops
    // (he talks over her)
    talk() {
      if (!line.start({ mode: 'here', timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, out: 'unknown', ear: 'keyboard' })) return false;
      clear(); draw();
      return true;
    },
    send: (text: string) => line.final(text),
    stop() { clear(); draw(); return line.stop(); },
    // the player has played this piece to its end
    ended(p: Piece) {
      if (queue[0] !== p) return;
      queue.shift();
      line.played(p);
      if (queue[0]) o.player.start(queue[0]);
      draw();
    },
    close() { shut = true; clear(); line.close(); },
  };
}
export type Shell = ReturnType<typeof makeShell>;
