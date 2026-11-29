// The talk line core: one client state machine for her talk line (lines.ts). Pure TypeScript, no screen, no sound.
// - open: the two service-token headers and the subprotocol ae-voice; a closed line opens again after a growing wait.
// - one turn at a time: start, heard (partials by the 0.32 s rule, then the final), stop, played; it ends at done or error.
// - her sound: each 'audio' header line and the one binary frame after it become one piece (event 'sound').
// - played: the app reports each piece that has played to its end; the core sends one `played` for a sentence (her line: "the
//   client has played that sentence"), when its sound is whole (a piece of another sentence came, or her done or error) and every
//   piece of it that came has played. Never for her start cue (id 0), after his stop, for a turn before, or for a turn of a line
//   that has closed; never twice.
// - her ping (every 25 s) is a control frame that the platform socket answers itself: the core keeps no idle timer and sends no
//   ping of its own. Not proved on the phone's socket (kind P): that the phone's socket answers her ping is not yet seen.
import { MAX_FRAME, PAUSE_MS, PROTOCOL, parseLine } from './lines.ts';
import type { FromHer, Out, Mode, ToHer, Voice, Word } from './lines.ts';

export const FIRST_WAIT_MS = 500, MAX_WAIT_MS = 30_000;   // opening again: 0.5 s, 1 s, 2 s, ... at most 30 s

// the part of a WebSocket that the core uses (React Native's WebSocket and the ws package both fit)
export type LineSocket = {
  binaryType: string;
  onopen: (() => void) | null;
  onmessage: ((e: { data: unknown }) => void) | null;
  onerror: (() => void) | null;
  onclose: (() => void) | null;
  send(data: string): void;
  close(): void;
};
export type Connect = (url: string, protocols: string[], headers: Record<string, string>) => LineSocket;

export type Piece = { turn: number; id: number; seq: number; sampleRate: number; pcm: ArrayBuffer };
export type TalkEvent =
  | Exclude<FromHer, { type: 'audio' }>
  | { type: 'open' }
  | { type: 'closed'; opened: boolean; retryMs: number | null }   // retryMs null: closed by the app, no new open
  | ({ type: 'sound' } & Piece)
  | { type: 'too-big' };                                          // a line over MAX_FRAME was not sent

export type StartOptions = { mode: Mode; timeZone: string; out: Out; ear: string };
export type TalkLineOptions = { address: string; clientId: string; clientSecret: string; connect: Connect; on: (e: TalkEvent) => void };

// https://<host> -> wss://<host>/companion/voice
export const lineUrl = (address: string) => `${address.replace(/\/$/, '').replace(/^http/, 'ws')}/companion/voice`;

export function makeTalkLine(o: TalkLineOptions) {
  let ws: LineSocket | null = null, open = false, wanted = false, fails = 0;
  let retry: ReturnType<typeof setTimeout> | undefined, pause: ReturnType<typeof setTimeout> | undefined;
  let turn = 0, live = false, final = false, stopped = false, ear = '', said = '', partial = '';
  let head: { id: number; seq: number; sampleRate: number } | null = null;
  // her sound of this turn, for `played`: the pieces passed on that have not played yet ("id/seq"), the sentence whose pieces
  // came last (its sound is whole only at her done or error), and the sentences reported
  let unplayed = new Set<string>(), last = 0, told = new Set<number>();
  const key = (p: { id: number; seq: number }) => `${p.id}/${p.seq}`;
  const forget = () => { unplayed = new Set(); last = 0; told = new Set(); };

  const put = (j: ToHer) => {
    if (!ws || !open) return false;
    const s = JSON.stringify(j);
    if (new TextEncoder().encode(s).length > MAX_FRAME) { o.on({ type: 'too-big' }); return false; }
    ws.send(s);
    return true;
  };
  const endTurn = () => { live = false; head = null; clearTimeout(pause); };
  const tell = (id: number) => {
    if (id < 1 || stopped || told.has(id) || (id === last && live) || [...unplayed].some((k) => k.startsWith(`${id}/`))) return;
    if (put({ type: 'played', id })) told.add(id);
  };

  function message(data: unknown) {
    if (typeof data !== 'string') {                             // a binary frame: her sound, after its header line
      const h = head;
      head = null;
      if (!h || stopped || !(data instanceof ArrayBuffer)) return;
      if (h.id >= 1) { const before = last; last = h.id; unplayed.add(key(h)); if (before !== h.id) tell(before); }
      o.on({ type: 'sound', turn, ...h, pcm: data });
      return;
    }
    const j = parseLine(data);
    if (!j) return;
    if (j.type === 'audio') { head = { id: j.id, seq: j.seq, sampleRate: j.sampleRate }; return; }
    if (j.type === 'sentence' && stopped) return;               // after his stop no sentence of that turn reaches him
    if (j.type === 'done' || j.type === 'error') { endTurn(); tell(last); }
    o.on(j);
  }

  function connect() {
    let opened = false;
    const s = ws = o.connect(lineUrl(o.address), [PROTOCOL], { 'CF-Access-Client-Id': o.clientId, 'CF-Access-Client-Secret': o.clientSecret });
    s.binaryType = 'arraybuffer';
    s.onopen = () => { opened = open = true; fails = 0; o.on({ type: 'open' }); };
    s.onmessage = (e) => message(e.data);
    s.onerror = () => {};                                       // the close that follows says it
    s.onclose = () => {
      if (ws !== s) return;
      ws = null; open = false;
      endTurn(); forget();                                      // nothing of a turn on a closed line is reported on the next one
      const retryMs = wanted ? Math.min(MAX_WAIT_MS, FIRST_WAIT_MS * 2 ** fails++) : null;
      if (retryMs != null) retry = setTimeout(() => { retry = undefined; connect(); }, retryMs);
      o.on({ type: 'closed', opened, retryMs });
    };
  }

  return {
    open() { wanted = true; if (!ws && retry === undefined) connect(); },
    close() { wanted = false; clearTimeout(retry); retry = undefined; ws?.close(); },
    // false: the line is not open, or a turn of this line runs (her contract: one turn at a time)
    start(s: StartOptions) {
      if (live || !put({ type: 'start', mode: s.mode, timeZone: s.timeZone, out: s.out })) return false;
      turn++; live = true; final = false; stopped = false; ear = s.ear; said = ''; partial = ''; head = null; forget();
      return true;
    },
    // the ear's text so far, at each change: a partial goes out only after PAUSE_MS with no new word, never at each word
    hear(text: string) {
      if (!live || final || stopped || text === said) return;
      said = text;
      clearTimeout(pause);
      pause = setTimeout(() => { if (said.trim() && said !== partial && put({ type: 'heard', text: said, final: false, ear })) partial = said; }, PAUSE_MS);
    },
    // his turn; no partial after it
    final(text: string, more: { words?: Word[]; voice?: Voice } = {}) {
      if (!live || final || stopped || !put({ type: 'heard', text, final: true, ear, ...more })) return false;
      final = true;
      clearTimeout(pause);
      return true;
    },
    // he interrupts her: nothing more of this turn is passed on or reported; the turn ends at her done or error
    stop() {
      if (!live || stopped) return false;
      stopped = true;
      clearTimeout(pause);
      return put({ type: 'stop' });
    },
    // the player has played this piece to its end; its sentence's `played` goes out when the rule above holds (see tell)
    played(p: Piece) { if (p.turn === turn && unplayed.delete(key(p))) tell(p.id); },
  };
}
export type TalkLine = ReturnType<typeof makeTalkLine>;
