// The talk machine (slice 1, "the pocket talk"): a talk is a row of turns on her talk line (talk-line.ts) with the phone's sound
// (the sound port), and one note of plain words for the screen. Pure TypeScript, no screen: the app draws its view; the tests give
// a fake line, a fake sound, a fake press and a fake clock. The rules T1 to T15 of the frozen flows of slice 1.
// - Talk with no talk open: the sound opens (only while the app is in front), then a start goes out whenever no turn of the talk
//   runs, no sound of hers waits or plays, the line is open and no wait after her busy runs (T1, T6, T11 b).
// - Talk while she listens: his end (T3). Talk while she thinks or speaks: he talks over her; the next start waits for her done
//   of the stopped turn (T8).
// - End, her errors, a call, the earbuds gone, 30 s with no start taken: the talk closes, with its note (T7, T9, T11 c, T12).
// - Her state on the screen comes from her lines of a turn of this talk; idle while her sound still plays shows speaking.
import type { Outside } from '../outside/port.ts';
import type { Sound } from '../sound/port.ts';
import { MAX_FRAME } from '../talk/lines.ts';
import type { ErrorCode, Out } from '../talk/lines.ts';
import { FIRST_WAIT_MS, MAX_WAIT_MS, makeTalkLine, realClock } from '../talk/talk-line.ts';
import type { Clock, Connect, Piece, TalkEvent } from '../talk/talk-line.ts';
import { FIRST, step } from './shell.ts';
import type { Door, Screen } from './shell.ts';

export const RATE = 16_000;          // his sound: 16 kHz (the sound port)
export const PATIENCE_MS = 30_000;   // T11 c

// the words of the notes (N1 to N6 and N11 are the words of her own page)
export const N1 = 'I heard nothing. Tap Talk and try again.';
export const N2 = 'She is still answering.';
export const N3 = 'Her ears are not ready. Try again.';
export const N4 = 'Her voice did not come through. Her words are above.';
export const N5 = 'Her plan has no room right now.';
export const N6 = 'She could not answer. Ask again.';
export const N7 = 'The voice line dropped. Opening it again.';
export const N8 = 'A call or another app took the sound. Tap Talk to go on.';
export const N9 = 'The microphone is off for this app. Turn it on in Settings.';
export const N10 = "The phone's sound did not start. Tap Talk and try again.";
export const N11 = 'The voice line dropped. Tap Talk again.';
export const N12 = 'I heard nothing more. The talk is closed.';
export const N13 = 'Your earbuds went away. Tap Talk to go on.';
const ERRORS: Partial<Record<ErrorCode, string>> = { empty: N1, ears: N3, voice: N4, plan_limit: N5 };   // any other code: N6

export type View = Screen & { note: string };
export const FIRST_VIEW: View = { ...FIRST, note: '' };

// T15: a file of her sound that an older build left (her-*, or any .wav); the app deletes each at its start
export const oldSound = (name: string) => /^her-|\.wav$/i.test(name);

// front: whether the app is in front when the talk machine is made (T10, T14: a press that started the app waits for the front)
export function makeTalk(o: { door: Door; connect: Connect; sound: Sound; outside: Outside; show: (v: View) => void; clock?: Clock; front?: boolean }) {
  const clock = o.clock ?? realClock;
  let screen = FIRST, note = '', out: Out = 'unknown', playing: Piece[] = [];
  let talk: 'off' | 'opening' | 'on' = 'off', opening = false, front = o.front ?? true, kept = false, shut = false, mic = false;
  // the turn as the talk sees it: none; asked (a start went out); on (she listened); stopped (he stopped it, her done is awaited)
  let turn: 'none' | 'asked' | 'on' | 'stopped' = 'none', turns = 0, busy = 0;
  let pending: string | null = null;   // a typed line waiting for her listening when sent with no voice talk open
  let retry: (() => void) | undefined, patience: (() => void) | undefined;

  const shown = () => (screen.state === 'idle' && playing.some((p) => p.id > 0) ? 'speaking' : screen.state);
  const draw = () => { if (!shut) o.show({ ...screen, state: shown(), note }); };
  const halt = () => { if (playing.length) { playing = []; o.sound.halt(); } };
  const mine = () => turn === 'asked' || turn === 'on';

  // after each change: the microphone gate, the next start, the patience, the screen
  function settle() {
    const hear = talk === 'on' && line.hearing();
    if (hear !== mic) { mic = hear; o.sound.mic(hear); }
    if (talk === 'on' && turn === 'none' && !playing.length && !retry &&
      line.start({ mode: 'here', timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, out, ear: 'keyboard', rate: RATE })) turn = 'asked';
    const waits = talk === 'on' && turn !== 'on' && !playing.length;   // for her line to open, or for a start to be taken
    if (waits && !patience) patience = clock(PATIENCE_MS, () => { patience = undefined; close(note === N2 ? N2 : N11); });
    if (!waits && patience) { patience(); patience = undefined; }
    draw();
  }

  // the talk closes (T7, T9, T11 c, T12): a stop if a turn of it runs; her sound halts; idle at once; the sound given back
  function close(n: string) {
    if (talk === 'off') return;
    if (mine() && line.stop()) turn = 'stopped';
    if (talk === 'on') { playing = []; o.sound.close(); }   // an open that has not come back yet is closed when it comes (open)
    talk = 'off'; note = n; mic = false;
    retry?.(); retry = undefined;
    screen = { ...screen, state: 'idle' };
    settle();
  }

  async function open() {   // T1
    if (!front) { kept = true; return; }   // T10: a talk never opens while the app is not in front; the press acts when it is
    if (opening) return;
    talk = 'opening'; opening = true; note = '';
    draw();
    const r = await o.sound.open();
    opening = false;
    if (talk !== 'opening') { if (r.ok) o.sound.close(); return; }   // End came while the sound opened
    if (!r.ok) { talk = 'off'; note = r.why === 'microphone' ? N9 : N10; draw(); return; }
    talk = 'on'; out = r.out; turns = 0; busy = 0;
    if (turn === 'stopped') note = N2;   // her old answer still ends: the start waits for her done of it
    settle();
  }

  // her end of a turn: done, or an error
  function ended(e: Extract<TalkEvent, { type: 'done' | 'error' }>) {
    const asked = mine();
    turn = 'none';
    pending = null;
    if (!asked) return;   // the end of a turn he stopped
    screen = { ...screen, state: 'idle' };
    if (e.type === 'done') return;
    if (talk !== 'on') { note = e.code === 'busy' ? N2 : ERRORS[e.code] ?? N6; return; }
    if (e.code !== 'busy') return close(e.code === 'empty' && turns > 1 ? N12 : ERRORS[e.code] ?? N6);
    note = N2;   // T9: busy: the start goes out again after the growing wait
    retry = clock(Math.min(MAX_WAIT_MS, FIRST_WAIT_MS * 2 ** busy++), () => { retry = undefined; settle(); });
  }

  const line = makeTalkLine({ ...o.door, connect: o.connect, clock, on: (e) => {
    if (e.type === 'sound') { if (talk === 'on') { playing.push(e); o.sound.play(e); } }
    else if (e.type === 'open') screen = step(screen, e);
    else if (e.type === 'closed') {   // T11 b: nothing of the cut turn is reported (the core); the start goes out again when it opens
      screen = step(screen, e);
      const was = mine();
      turn = 'none';
      pending = null;
      if (talk === 'on') { halt(); note = N7; retry?.(); retry = undefined; }
      else if (was) note = N11;
    }
    else if (e.type === 'done' || e.type === 'error') ended(e);
    else if (e.type !== 'too-big' && mine()) {
      screen = step(screen, e);
      if (e.type === 'state' && e.state === 'listening' && turn === 'asked') {
        turn = 'on'; if (talk === 'on') turns++; busy = 0; note = '';
        if (pending !== null) {
          const text = pending; pending = null;
          if (!line.final(text)) { if (line.stop()) turn = 'stopped'; screen = { ...screen, state: 'idle' }; }
        }
      }   // T13
    }
    settle();
  } });

  const unSound = o.sound.listen((e) => {
    if (e.type === 'frame') { line.frame(e.pcm); return; }
    if (e.type === 'taken') return close(N8);
    if (e.type === 'out') { out = e.out; if (e.lost) close(N13); return; }
    const i = playing.findIndex((p) => p.turn === e.turn && p.id === e.id && p.seq === e.seq);
    if (i < 0) return;   // a piece that was halted
    const [p] = playing.splice(i, 1);
    if (e.type === 'ended') line.played(p);
    settle();
  });

  // Talk (and a press from outside, T14)
  function press(): Promise<void> | void {
    if (talk === 'off') return open();
    if (talk !== 'on') return;
    const now = shown();
    if (now === 'listening') { line.end(); return settle(); }   // T3
    if (now !== 'thinking' && now !== 'speaking') return;
    halt();   // T8: he talks over her
    if (mine() && line.stop()) { turn = 'stopped'; note = N2; }
    screen = { ...screen, state: 'idle' };
    settle();
  }
  const unOutside = o.outside.listen(() => void press());
  line.open();
  if (o.outside.take()) void press();

  return {
    talk: press,
    // T4 + one mind: inside a talk while she listens, sends the final of ear "keyboard" on the open turn;
    // with no voice talk open, starts a single silent turn on the same /companion/voice line without opening the mic
    send(text: string) {
      if (talk === 'on') {
        if (shown() !== 'listening' || !line.final(text)) return false;
        settle();
        return true;
      }
      if (talk !== 'off' || turn !== 'none' || !text.trim()) return false;
      if (new TextEncoder().encode(JSON.stringify({ type: 'heard', text, final: true, ear: 'keyboard' })).length > MAX_FRAME) return false;
      if (!line.start({ mode: 'here', timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, out: 'unknown', ear: 'keyboard' })) return false;
      turn = 'asked';
      pending = text;
      note = '';
      settle();
      return true;
    },
    end() {
      if (talk !== 'off') return close('');   // T7: no note
      if (mine() && line.stop()) turn = 'stopped';
      pending = null;
      note = '';
      screen = { ...screen, state: 'idle' };
      settle();
    },
    // T10: the app came to the front or left it; an open talk goes on either way
    front(on: boolean) {
      front = on;
      if (on && kept) { kept = false; void press(); }
    },
    // the app goes: the talk and the line close, nothing more is drawn
    close() {
      shut = true;
      if (talk !== 'off') close('');
      else if (mine() && line.stop()) turn = 'stopped';
      pending = null;
      unSound(); unOutside(); line.close();
    },
  };
}
export type Talk = ReturnType<typeof makeTalk>;
