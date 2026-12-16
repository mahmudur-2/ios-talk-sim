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
// - his sound (T2 of slice 1): each frame goes out as one binary frame only while she listens in his turn (from her listening to
//   his end, his final, his stop, the first line of hers that ends her listening, or the close). `end` (T3): once a turn.
// - a dead line (T11 a): 5 s after a start with no line of hers, the core closes the line itself, and it opens again as above.
// - every wait runs on the clock given in the options (a test moves it); the phone's own clock when none is given.
import { MAX_FRAME, PAUSE_MS, PROTOCOL, parseLine } from './lines.ts';
import type { FromHer, Out, Mode, ToHer, Voice, Word } from './lines.ts';
import { parseNeed } from './needs.ts';
import type { NeedFromHer, NeedToHer } from './needs.ts';

export const FIRST_WAIT_MS = 500, MAX_WAIT_MS = 30_000;   // opening again: 0.5 s, 1 s, 2 s, ... at most 30 s
export const DEAD_MS = 5_000;                             // T11 a: a start with no line of hers for 5 s: the line is dead

// the clock: runs f after ms; the function given back cancels it
export type Clock = (ms: number, f: () => void) => () => void;
export const realClock: Clock = (ms, f) => { const t = setTimeout(f, ms); return () => clearTimeout(t); };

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
// a frame of his sound goes out through the same send: the platform sockets (React Native's, Node's) take an ArrayBuffer
type Wire = { send(data: string | ArrayBuffer): void };

export type Piece = { turn: number; id: number; seq: number; sampleRate: number; pcm: ArrayBuffer };
export type TalkEvent =
  | Exclude<FromHer, { type: 'audio' }>
  | NeedFromHer
  | { type: 'open' }
  | { type: 'closed'; opened: boolean; retryMs: number | null }   // retryMs null: closed by the app, no new open
  | ({ type: 'sound' } & Piece)
  | { type: 'too-big' };                                          // a line over MAX_FRAME was not sent

export type StartOptions = { mode: Mode; timeZone: string; out: Out; ear: string; rate?: number; tap?: boolean };   // rate: of his sound frames; tap: he ends the turn himself (a typed turn)
export type TalkLineOptions = { address: string; clientId: string; clientSecret: string; connect: Connect; on: (e: TalkEvent) => void; clock?: Clock };

// https://<host> -> wss://<host>/companion/voice
export const lineUrl = (address: string) => `${address.replace(/\/$/, '').replace(/^http/, 'ws')}/companion/voice`;

export function makeTalkLine(o: TalkLineOptions) {
  const clock = o.clock ?? realClock;
  let ws: LineSocket | null = null, open = false, wanted = false, fails = 0;
  let retry: (() => void) | undefined, pause: (() => void) | undefined, dead: (() => void) | undefined;
  let turn = 0, live = false, final = false, stopped = false, ear = '', said = '', partial = '';
  let ears: 'wait' | 'on' | 'over' = 'over';   // her listening in this turn: not yet; now (his sound goes out); over for this turn
  let head: { id: number; seq: number; sampleRate: number } | null = null;
  // her sound of this turn, for `played`: the pieces passed on that have not played yet ("id/seq"), the sentence whose pieces
  // came last (its sound is whole only at her done or error), and the sentences reported
  let unplayed = new Set<string>(), last = 0, told = new Set<number>();
  const key = (p: { id: number; seq: number }) => `${p.id}/${p.seq}`;
  const forget = () => { unplayed = new Set(); last = 0; told = new Set(); };

  const put = (j: ToHer | NeedToHer) => {
    if (!ws || !open) return false;
    const s = JSON.stringify(j);
    if (new TextEncoder().encode(s).length > MAX_FRAME) { o.on({ type: 'too-big' }); return false; }
    ws.send(s);
    return true;
  };
  const endTurn = () => { live = false; ears = 'over'; head = null; pause?.(); dead?.(); dead = undefined; };
  const tell = (id: number) => {
    if (id < 1 || stopped || told.has(id) || (id === last && live) || [...unplayed].some((k) => k.startsWith(`${id}/`))) return;
    if (put({ type: 'played', id })) told.add(id);
  };

  function message(data: unknown) {
    if (typeof data !== 'string') {                             // a binary frame: her sound, after its header line
      dead?.(); dead = undefined;                               // a line of hers came: the line lives
      const h = head;
      head = null;
      if (!h || stopped || !(data instanceof ArrayBuffer)) return;
      if (h.id >= 1) { const before = last; last = h.id; unplayed.add(key(h)); if (before !== h.id) tell(before); }
      o.on({ type: 'sound', turn, ...h, pcm: data });
      return;
    }
    const j = parseLine(data);
    if (!j) {
      const n = parseNeed(data);
      if (n) o.on(n);
      return;
    }
    dead?.(); dead = undefined;                                 // a line of hers came: the line lives
    if (j.type === 'audio') { head = { id: j.id, seq: j.seq, sampleRate: j.sampleRate }; return; }
    if (j.type === 'sentence' && stopped) return;               // after his stop no sentence of that turn reaches him
    if (j.type === 'state' && j.state === 'listening') { if (ears === 'wait') ears = 'on'; }
    else if ((j.type === 'state' || j.type === 'heard') && ears === 'on') ears = 'over';
    if (j.type === 'done' || j.type === 'error') { endTurn(); tell(last); }
    o.on(j);
  }

  function connect() {
    let opened = false;
    const s = ws = o.connect(lineUrl(o.address), [PROTOCOL], { 'CF-Access-Client-Id': o.clientId, 'CF-Access-Client-Secret': o.clientSecret });
    s.binaryType = 'arraybuffer';
    s.onopen = () => { opened = open = true; fails = 0; o.on({ type: 'open' }); };
    s.onmessage = (e) => { if (ws === s) message(e.data); };   // nothing comes from a line the core has let go
    s.onerror = () => {};                                       // the close that follows says it
    s.onclose = () => {
      if (ws !== s) return;
      ws = null; open = false;
      endTurn(); forget();                                      // nothing of a turn on a closed line is reported on the next one
      const retryMs = wanted ? Math.min(MAX_WAIT_MS, FIRST_WAIT_MS * 2 ** fails++) : null;
      if (retryMs != null) retry = clock(retryMs, () => { retry = undefined; connect(); });
      o.on({ type: 'closed', opened, retryMs });
    };
  }
  // T11 a: the core closes the line itself, at once; the platform's own close event comes later and finds no line of the core
  const cut = () => { const s = ws; s?.onclose?.(); s?.close(); };

  return {
    open() { wanted = true; if (!ws && retry === undefined) connect(); },
    close() { wanted = false; retry?.(); retry = undefined; ws?.close(); },
    // false: the line is not open, or a turn of this line runs (her contract: one turn at a time)
    start(s: StartOptions) {
      if (live || !put({ type: 'start', mode: s.mode, timeZone: s.timeZone, out: s.out, rate: s.rate, tap: s.tap })) return false;
      turn++; live = true; final = false; stopped = false; ears = 'wait'; ear = s.ear; said = ''; partial = ''; head = null; forget();
      dead = clock(DEAD_MS, cut);
      return true;
    },
    // 20 ms of his sound: one binary frame, only while she listens in his turn (T2); false: not sent
    frame(pcm: ArrayBuffer) {
      if (ears !== 'on' || !ws || !open) return false;
      (ws as Wire).send(pcm);
      return true;
    },
    // he is done (T3): once a turn; his frames stop
    end() {
      if (!live || final || stopped || !put({ type: 'end' })) return false;
      final = true; ears = 'over';
      pause?.();
      return true;
    },
    hearing: () => ears === 'on' && open,   // his sound goes out now (the phone's microphone gate follows it)
    // the ear's text so far, at each change: a partial goes out only after PAUSE_MS with no new word, never at each word
    hear(text: string) {
      if (!live || final || stopped || text === said) return;
      said = text;
      pause?.();
      pause = clock(PAUSE_MS, () => { if (said.trim() && said !== partial && put({ type: 'heard', text: said, final: false, ear })) partial = said; });
    },
    // his turn; no partial after it
    final(text: string, more: { words?: Word[]; voice?: Voice } = {}) {
      if (!live || final || stopped || !put({ type: 'heard', text, final: true, ear, ...more })) return false;
      final = true; ears = 'over';
      pause?.();
      return true;
    },
    // he interrupts her: nothing more of this turn is passed on or reported; the turn ends at her done or error. The line says which
    // of her sentences he heard last (0: none): a stop without it is a dropped line to her, and no done would come
    stop() {
      if (!live || stopped) return false;
      stopped = true; ears = 'over';
      pause?.();
      return put({ type: 'stop', played: Math.max(0, ...told) });
    },
    // he stops her sound after her done came: she is told how far it got; false: no sound of the last turn was left
    hush() {
      if (live || stopped || !unplayed.size) return false;
      stopped = true;
      return put({ type: 'stop', played: Math.max(0, ...told) });
    },
    // the player has played this piece to its end; its sentence's `played` goes out when the rule above holds (see tell)
    played(p: Piece) { if (p.turn === turn && unplayed.delete(key(p))) tell(p.id); },
    // rows 10, 12, 13: send a needs-protocol message (yes/no/history/dropped) on the same /companion/voice socket
    need: (j: NeedToHer) => put(j),
    // force-close a wedged socket (same path as DEAD_MS) so live state resets and the line reconnects
    cut,
  };
}
export type TalkLine = ReturnType<typeof makeTalkLine>;
