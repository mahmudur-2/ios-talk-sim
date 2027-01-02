// A talk that outlives its wire: the phone's half (the other half lies with her server). The phone loses the network for a moment (a car, a lift, from Wi-Fi to the
// cell), or the wire is dead and nobody says so; the talk goes on. To the line core (talk-line.ts) this is one socket that never broke.
// - The line has a key (the header ae-stays). When its wire breaks it comes back on a new one with that key and the number of her lines that are here. Each side gives the
//   other what it missed, in its order, each thing once: first his (a stop in the gap counts before anything she still has to say), then hers.
// - A dead wire that looks open: while something goes on the phone says every second how much it has, and she answers at once. Nothing from her for 2.5 s (4 s while his
//   sound goes up, for the question waits behind it): a new wire is opened. The old one is used until the new one is there, and what both of them bring counts once.
// - After `keep` (she says how long she waits) without a way back, or when she does not know the key any more, the line ends as it always did, and the core opens a new one.
// - A server that does not say `keep` is one of before: then nothing here does anything.
import { realClock } from './talk-line.ts';
import type { Clock, Connect, LineSocket } from './talk-line.ts';

export const HEADER = 'ae-stays';   // another name than in the app of Jan 2, 6 AM (ae-steady): that one gave a broken line up before she did, so her side knows it only as an app of before
export const BEAT_MS = 1_000, BUSY_MS = 12_000, SILENT_MS = 2_500, SILENT_UP_MS = 4_000, HANGS_MS = 5_000;
const PAUSES = [0, 300, 600, 1_000], MOST = 4 * 1024 * 1024, WORD = '{"type":"steady"';   // MOST: of his lines that she has not confirmed: two minutes of his sound
const word = (o: object) => JSON.stringify({ type: 'steady', ...o });
const made = () => Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('');   // her gate says who may come; the key only says which talk it is

type Data = string | ArrayBuffer;
type Wire = Omit<LineSocket, 'send'> & { send(data: Data): void };
type Closed = { reason?: string } | undefined;

// tells: the line has no wire (true), or has one again
export function steady(connect: Connect, { clock = realClock, now = Date.now, key = made, tells }: { clock?: Clock; now?: () => number; key?: () => string; tells?: (away: boolean) => void } = {}): Connect {
  return (url, protocols, headers) => {
    const id = key(), kept: { n: number; data: Data; size: number }[] = [];
    let wire: Wire | null = null, next: Wire | null = null;                 // next: a new one; she has not said yet what she has
    let open = false, over = false, keep = 0, plain = false;                 // keep: ms she waits for us; plain: a server of before
    let sent = 0, got = 0, size = 0, told = 0;                               // his lines, hers that came, and how much of his she has not confirmed; told: what the new wire was asked for with
    let heard = 0, used = 0, up = 0, asked = 0, broke = 0, tries = 0, slack = 1, calm = 0;   // the hours of: her last sign, the last thing that went on, his last sound; the oldest question without an answer; since when there is no good wire; calm: when the newest wire came
    let beats: (() => void) | undefined, waits: (() => void) | undefined, hangs: (() => void) | undefined;

    const line: LineSocket = {
      binaryType: 'arraybuffer', onopen: null, onmessage: null, onerror: null, onclose: null,
      send(data: Data) {
        if (over) return;
        used = now(); if (typeof data !== 'string') up = used;
        if (!plain) { const k = { n: ++sent, data, size: typeof data === 'string' ? data.length : data.byteLength }; kept.push(k); size += k.size; while (size > MOST) size -= kept.shift()!.size; }
        wire?.send(data); beat();
      },
      // he ends it himself, or the core has given it up: she waits for nobody
      close() {
        if (over) return;
        if (wire && !broke) { if (keep) wire.send(word({ over: true })); keep = 0; wire.close(); return; }
        // the wire is dead, or gone: to him it is over now, and she hears of it on one more wire. Without that the new wire that was on its way brought the talk back, and it held her ear against his next one
        const old = wire; wire = null; drop(old); waits?.(); hangs?.();
        if (keep) leaves(next ?? asks(got));
        next = null; clock(0, () => ends());
      },
    };
    const has = (n: number) => { while (kept.length && kept[0]!.n <= n) size -= kept.shift()!.size; };
    const drop = (w: Wire | null) => { if (!w) return; w.onopen = w.onmessage = w.onclose = null; w.onerror = () => {}; w.close(); };
    function ends(e?: Closed) {
      if (over) return;
      over = true; beats?.(); waits?.(); hangs?.(); kept.length = 0;
      const all = [wire, next]; wire = next = null; all.forEach(drop);
      if (broke) tells?.(false);
      line.onclose?.(e);
    }

    const asks = (n: number) => connect(url, protocols, { ...headers, [HEADER]: `${id} ${n}` }) as unknown as Wire;
    // the last wire of a talk that is over: what of his she did not get (his stop, how far he heard her), then that it is over
    function leaves(w: Wire) {
      const mine = kept.slice();
      w.onopen = w.onclose = null; w.onerror = () => {};
      w.onmessage = (e) => {
        const back = typeof e.data === 'string' && e.data.startsWith(WORD) ? (JSON.parse(e.data) as { back?: number }).back : undefined;
        if (typeof back !== 'number') return;
        for (const k of mine) if (k.n > back) w.send(k.data);
        w.send(word({ over: true })); drop(w);
      };
      clock(HANGS_MS, () => drop(w));
    }

    // from: how many of her lines were here when this wire was asked for. What the wire of before still brought meanwhile comes again on this one, and is passed over
    function listen(w: Wire, from: number, first: boolean) {
      let n = from;
      w.binaryType = 'arraybuffer';
      w.onopen = () => { if (!first) return; open = true; line.onopen?.(); };
      w.onerror = () => {};
      w.onmessage = (e) => {
        if (over || (w !== wire && w !== next)) return;
        heard = now(); asked = 0;
        if (typeof e.data === 'string' && e.data.startsWith(WORD)) return hers(w, e.data);
        if (!keep && !plain) { plain = true; kept.length = size = 0; }       // she would have said it before anything else
        if (++n <= got) return;
        got = n; used = heard; beat();
        line.onmessage?.(e);
      };
      w.onclose = (e) => {
        if (over) return;
        if (w === next) { next = null; hangs?.(); return e?.reason === 'gone' || refused(e) ? ends(e) : missed(); }
        if (w !== wire) return;
        wire = null;
        if (next) return;                                                    // a new one is on its way: she has closed this one for it
        // it never opened, she keeps nothing, or nothing has come for so long that she waits no more (the iPhone had put the app to sleep): the core opens a new line sooner than this one could come back
        if (!open || !keep || now() - heard > keep) return ends(e);
        again();
      };
    }
    const refused = (e: Closed) => /\b(30[1278]|40[13])\b/.test(e?.reason ?? '');

    function hers(w: Wire, text: string) {
      let j: { keep?: number; got?: number; back?: number } = {};
      try { j = JSON.parse(text); } catch { return; }
      if (typeof j.keep === 'number') { keep = j.keep; beat(); }
      if (typeof j.got === 'number') has(j.got);
      if (typeof j.back !== 'number' || w !== next) return;
      if (kept.length && kept[0]!.n > j.back + 1) return ends();             // more than is kept here was lost: no honest way back
      const old = wire;
      wire = next; next = null; hangs?.(); waits?.(); broke = 0; tries = 0; calm = now(); drop(old);
      has(j.back); for (const k of kept) wire.send(k.data);
      wire.send(word({ now: true }));
      tells?.(false); beat();
    }

    // a new wire did not come. The old one may speak again: then it was only slow
    const missed = () => { if (wire && heard > broke) { broke = 0; tries = 0; tells?.(false); } else again(); };
    // no wire, or one that is silent: a new one, at once and then after growing waits, for as long as she waits
    function again() {
      if (over || next) return;
      if (!broke) { broke = now(); tells?.(true); }
      if (now() - broke > keep) return ends();
      waits?.();
      waits = clock(PAUSES[Math.min(tries++, PAUSES.length - 1)]!, () => {
        waits = undefined;
        if (over || next) return;
        told = got;
        const w = next = asks(told);
        listen(w, told, false);
        hangs = clock(HANGS_MS, () => { if (next !== w) return; next = null; drop(w); missed(); });
      });
    }

    // once a second while something goes on. While a new wire is asked for she keeps what it was asked with: the old one may still have brought more
    const most = () => (now() - up < BEAT_MS ? SILENT_UP_MS : SILENT_MS) * slack;
    function beat() {
      if (beats || over || !keep) return;
      beats = clock(asked ? Math.max(50, Math.min(BEAT_MS, asked + most() - now())) : BEAT_MS, () => {
        beats = undefined;
        if (over || !keep || now() - used > BUSY_MS) { asked = 0; return; }
        if (wire) {
          if (now() - calm > 30_000) slack = 1;
          if (asked && now() - asked >= most() && !next && !waits) { slack = Math.min(8, slack * 2); again(); }   // a wire that is only slow is not changed again and again: each time it gets longer
          wire.send(word({ got: next ? told : got })); asked ||= now();
        }
        beat();
      });
    }

    heard = now();
    wire = connect(url, protocols, { ...headers, [HEADER]: id }) as unknown as Wire;
    listen(wire, 0, true);
    return line;
  };
}
