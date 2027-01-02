// The talk machine (slice 1, "the pocket talk"): a talk is a row of turns on her talk line (talk-line.ts) with the phone's sound
// (the sound port), and one note of plain words for the screen. Pure TypeScript, no screen: the app draws its view; the tests give
// a fake line, a fake sound, a fake press and a fake clock. The rules T1 to T15 of the frozen flows of slice 1.
// - Talk with no talk open: the sound opens (only while the app is in front), then a start goes out whenever no turn of the talk
//   runs, no sound of hers waits or plays, the line is open and no wait after her busy runs (T1, T6, T11 b).
// - His first words of a talk are never cut off: from the moment the sound is open and his turn is asked for, the microphone is on and what it catches is kept (FIRST_MS at most). It
//   leaves the phone only when she listens, in front of what he says then (T2); does she not, it is gone. So the glass says "listening" from that moment on, and a touch then is his end.
// - Talk while she listens: his end (T3). Talk while she thinks or speaks: he talks over her; the next start waits for her done
//   of the stopped turn (T8).
// - His cut-in (cut-in.ts), only when her line gave the numbers and with earbuds in (on the loudspeaker only while nothing of hers
//   sounds, so while she thinks; while she talks too when her line says speaker and the phone takes her own sound out: clean): the microphone stays on while she thinks and talks; his words stop her as Talk does (T8), she is told where, and his turn
//   starts with his sound from its first word. A turn of it with no word in it closes nothing: she listens on. If the line drops while he
//   has the floor, his sound goes into his turn on the next line. From the end of her turn to the start of his the microphone stays on,
//   so a word on her last word is not lost. After rowMax cut-ins in a row (a television) she finishes one answer. In the background
//   only his own turn has the microphone, never her talk, unless he said yes to that (behind).
// - The roads of his microphone (sound/roads.ts): her line's word on them goes to the phone's sound, and to a line that gave one each report
//   on how the microphone runs goes back.
// - The screen stays on while a talk is open.
// - End, his quiet, no room in her plan, a call that he takes, 30 s with no start taken: the talk closes, with its note (T7, T9, T11 c, T12).
// - Nothing else ends it. A turn that went wrong (her voice, her ears, her mind): its note stands until she has heard him again, and she listens again; only after
//   FAILS of them in a row it closes. The sound moves (earbuds in or out, the loudspeaker): her voice goes on there by itself (sound/phone.ts). Something else has the
//   sound for a moment (a call that rings, Siri, an alarm): N13, no turn of his begins and his quiet closes nothing, and then she goes on where she was. A piece of hers
//   that cannot be played counts as played when its turn in the row comes: her side must not wait for it. The line drops in her answer: what is here of it plays to
//   its end, unless he has the floor or has begun to speak.
// - The wire of her line breaks for a moment (talk/steady.ts; a car, a lift, Wi-Fi to the cell): nothing of the talk is lost, and it goes on by itself. He reads of it (N7)
//   only when it lasts longer than GAP_MS and nothing of hers plays any more.
// - Her state on the screen comes from her lines of a turn of this talk; idle while her sound still plays shows speaking.
// - Her ear shut (mute): no sound of his leaves the phone and no turn of his starts, and the talk stays open; after MUTED_MS in which nothing
//   of hers goes on it closes, as after his quiet. Shut while she listens, it is the end of his turn: she answers what he has said so far, or, if
//   that was nothing, the talk waits. Shut while he has the floor, or while his turn is asked for, that turn still comes, with what he had said
//   by then. While she thinks or speaks she goes on, and his voice does not stop her. Talk opens her ear again.
// - A line that he writes in a talk (T4) is one more turn of it: she answers aloud, and her ear stays as it is. It goes out on the turn in which she
//   listens. Where none does and nothing of hers goes on (her ear is shut, or a start is on its way), it waits for her next listening and is that
//   turn's words, and the microphone stays off for it; a busy line or a new one keeps it waiting, and a talk that closes gives it back to him. While
//   she thinks or speaks it is refused, and stays in his field. One that crossed the end of her listening never reached her: it waits for the next one, or
//   is his again where she had just heard something else.
// - The pen shuts her ear (writing): he takes it in a talk for what is hard to say (an address, a name), so nothing is heard while his line is open, and when the
//   line goes her ear is as it was before. What he had said by then is his turn, as when he shuts her ear himself, for the pen comes in the middle of a thought:
//   "write to Sam at", and then the address. Her answer to that turn stands in letters and nothing of it sounds, unless the line has gone before she begins; a line
//   that he sends meanwhile ends it and is his next turn. What she thinks or says as he takes the pen goes on.
// - His written line, in a talk or alone, is on the screen from the moment it is taken until she answers, or until it is given back to him: it is never
//   gone from both.
// - Words of his that no turn will have (the line dropped, or the ear was shut, while a sound of his had just begun): N14, until she hears him again.
// - She thinks on (deepPending on her done): her promise was that this answer comes later, so End then stops nothing of that turn.
import type { Outside } from '../outside/port.ts';
import { saysName } from '../sound/hark.ts';
import type { Called } from '../sound/hark.ts';
import type { Sound, SoundEvent } from '../sound/port.ts';
import type { MicReport, Road } from '../sound/roads.ts';
import { MAX_FRAME, MAX_TEXT } from '../talk/lines.ts';
import { steady } from '../talk/steady.ts';
import type { ErrorCode, Out } from '../talk/lines.ts';
import type { NeedFromHer, NeedToHer } from '../talk/needs.ts';
import { FRAME_MS, THINK_MAX, gainOf, learn, loudest, makeCutIn } from '../talk/cut-in.ts';
import type { CutIn, EarAt } from '../talk/cut-in.ts';
import { FIRST_WAIT_MS, MAX_WAIT_MS, makeTalkLine, realClock } from '../talk/talk-line.ts';
import type { Clock, Connect, Piece, TalkEvent } from '../talk/talk-line.ts';
import { FIRST, step } from './shell.ts';
import type { Door, Screen } from './shell.ts';
import { FIRST_WAY_BACK, HISTORY_PAGE, applyWipe, callWayBack, isProvisionalLiveId, mergeHistory, oldestHistoryId, waitsToTell } from './thread.ts';
import type { ThreadItem, ThreadView, TurnOrigin, WayBackFetch, WayBackState } from './thread.ts';

export const RATE = 16_000;          // his sound: 16 kHz (the sound port)
export const ANEW_MS = 250;
export const MIND_MS = 1_500;        // a touch so soon after she began to listen, and no word heard: he has changed his mind, and she says nothing about it
export const PRESS_MS = 10_000;      // a press from outside that came before the app was in front acts within this time: a code to unlock the phone takes some seconds. Later he has long forgotten it, and her ear would open by surprise
export const SENT_MS = 10_000;       // of his sound that went to her this much is kept until she says what she read: the end rule (3 s at most) and her reading
export const PATIENCE_MS = 30_000;   // T11 c
export const MUTED_MS = 5 * 60_000;
export const GAP_MS = 2_500;
export const FIRST_MS = 4_000;
export const FAILS = 3;              // turns of hers in a row that went wrong

// the words of the notes (N1 to N6 and N11 are the words of her own page)
export const N1 = 'I heard nothing. Tap Talk and try again.';
export const N2 = 'She is still answering.';
export const N3 = 'Her ears are not ready. Try again.';
export const N4 = 'Her voice did not come through. Her words are above.';
export const N5 = 'Her plan has no room right now.';
export const N6 = 'She could not answer. Ask again.';
export const N7 = 'The voice line dropped. Opening it again.';
export const N8 = 'A call or another app took the sound. Tap Talk to go on.';
export const N9 = "The microphone is off for this app. Turn it on in the iPhone's Settings.";
export const N10 = "The phone's sound did not start. Tap Talk and try again.";
export const N11 = 'The voice line dropped. Tap Talk again.';
export const N12 = 'I heard nothing more. The talk is closed.';
export const N13 = 'Something else has the sound. She goes on when it is free.';
export const N14 = 'She did not get the end of that. Say or type the rest again.';
export const N15 = 'This is too long to send inside a talk. Press End, then Send.';
export const N16 = 'The line to her is closed. Your text is still here: press Send again in a moment.';
export const N17 = 'Her door did not open. Check your internet, then her address in Settings.';
export const N18 = 'Her door refused this phone. Check the two parts of the key in Settings.';
export const N19 = 'The voice line dropped. Press Send again.';   // N11 for a typed line, which is back in its field
const ERRORS: Partial<Record<ErrorCode, string>> = { empty: N1, ears: N3, voice: N4, plan_limit: N5 };   // any other code: N6

export type View = Screen & { note: string };
export const FIRST_VIEW: View = { ...FIRST, note: '' };

// T15: a file of her sound that an older build left (her-*, or any .wav); the app deletes each at its start
export const oldSound = (name: string) => /^her-|\.wav$/i.test(name);

// front: whether the app is in front when the talk machine is made (T10, T14: a press that started the app waits for the front)
export function makeTalk(o: {
  door: Door;
  connect: Connect;
  sound: Sound;
  outside: Outside;
  show: (v: View) => void;
  onThread?: (t: ThreadView) => void;
  onNeed?: (e: NeedFromHer) => void;
  onRestoreText?: (text: string) => void;
  onHeard?: () => void;   // she has heard a word of his. (His written line stands on the screen before that)
  canTalk?: () => boolean;
  clock?: Clock;
  now?: () => number;
  historyLimit?: number;
  fetch?: WayBackFetch;
  front?: boolean;
  name?: string;      // hers: what a talk that the phone began by itself has to begin with (sound/hark.ts)
  behind?: boolean;   // his own yes to a microphone that stays open for his cut-in while the app is in the background; without it, it closes there
}) {
  const clock = o.clock ?? realClock;
  const now = o.now ?? Date.now;
  const historyLimit = o.historyLimit ?? HISTORY_PAGE;
  let screen = FIRST, note = '', out: Out = 'unknown', playing: Piece[] = [];
  let talk: 'off' | 'opening' | 'on' = 'off', opening = false, front = o.front ?? true, kept: number | null = null, shut = false, mic = false;
  // the turn as the talk sees it: none; asked (a start went out); on (she listened); stopped (he stopped it, her done is awaited)
  let turn: 'none' | 'asked' | 'on' | 'stopped' = 'none', turns = 0, busy = 0;
  let muted = false, promised = false, thinksOn = false;   // muted: her ear is shut; promised: her last done said that she thinks on; thinksOn: that answer has not come yet
  let shutOut: number | null = 0, doorNote = '';   // the tries so far in which her door did not open (null: it has opened once, so the address is right), and what to tell him about it
  let unheard: string | null = null, twice = false;   // a typed line that went out and that she has not said back yet; twice: it goes out for the second time
  let pending: string | null = null;   // a typed line that waits for her listening: its own silent turn, or the next turn of an open talk
  let missed = false;                  // words of his went nowhere, and she has not heard him since
  let failed = '', fails = 0;          // the note of her last turn, which went wrong, until she has heard him again; such turns in a row
  let gone = false;                    // something else has the sound for a moment
  let first: ArrayBuffer[] | null = null, quick = false;   // what he says between his touch and her listening, in the first turn of a talk; quick: he was done by then
  let since = 0, mind = false;              // since when she listens; mind: he touched her again at once (MIND_MS)
  let byPen = false;                   // the pen has shut her ear: it opens again when his line goes
  let letters: 'no' | 'due' | 'on' = 'no';   // his pen has ended this turn (due): her answer to it stands in letters, if his line still stands there when she begins (on)
  let retry: (() => void) | undefined, patience: (() => void) | undefined, waiting: (() => void) | undefined;   // waiting: the end of a talk whose ear stays shut
  // unified thread state (memory only per guard (b): history, live typed/spoken turns, wipes, abilities, way-back)
  let items: ThreadItem[] = [], more = false, loadingHistory = false, historySync: 'none' | 'latest' | 'earlier' = 'none';
  let abilities: string[] | null = null, wayBackState: WayBackState = FIRST_WAY_BACK;
  const wipedIds = new Set<string>();
  let liveSeq = 0, turnOrigin: TurnOrigin = 'spoken';
  let turnHisId: string | null = null, turnHerId: string | null = null;
  let turnBefore: string | null = null;   // his line of the turn before
  let lastHisId: string | null = null, lastHerId: string | null = null;
  let unSound: (() => void) | null = null;

  // his cut-in. clean: the phone takes her own sound out of the microphone. cutTurn: the turn now is the one his voice started.
  // take: the pieces of the sentence that plays (also those that have ended), so that she can say it again; headAt: when the piece that
  // plays began; heldAt: since when she is silent, where she was (null: she is not); firstAt: when her voice began in this turn
  // newer: the numbers of a new line that wait until his turn has taken his sound (undefined: none wait)
  let cutIn: CutIn | null = null, newer: EarAt | null | undefined, clean = false, linked = false, cutTurn = false, spoke = false;   // spoke: her voice came right before this turn of his
  let sent: ArrayBuffer[] = [], sentN = 0;                    // his sound of this turn that went to her: the newest SENT_MS of it, and how many frames in all
  let take: Piece[] = [], headAt = 0, heldAt: number | null = null, firstAt: number | null = null;
  // report: how his microphone runs in this talk; asks: her line takes that report; own: how loud his words come, for each road without Apple's call processing
  let report: MicReport | null = null, asks = false;
  const own = new Map<Road, number>();
  const quieter = () => (report && report.road !== 'call' ? report.road : null);
  const runs = (r: MicReport) => { report = r; out = r.out; clean = r.processing; if (asks) line.mic(r); };
  const loud = new WeakMap<Piece, number>(), bad = new WeakSet<Piece>();   // bad: it cannot be played
  const lengthMs = (p: Piece) => (1000 * p.pcm.byteLength) / 2 / p.sampleRate;
  const hers = () => playing.some((p) => p.id > 0);
  const apart = () => out === 'earbuds' || (clean && speakerToo);   // her voice may play while he is heard
  const thinks = () => screen.state === 'thinking' || (screen.state === 'listening' && !line.hearing());   // from the end of her listening on, also before her line says it
  const still = () => clean && thinkToo && (heldAt !== null || (turn === 'on' && firstAt === null && (thinks() || screen.state === 'speaking') && !playing.length));   // nothing of hers sounds: she is silent for him (also when her turn is over already), or she thinks
  const watching = () => talk === 'on' && !muted && !!cutIn && !!o.sound.pause && (clean || out === 'earbuds') &&
    (cutIn.has() || ((front || o.behind === true) && (apart() ?
      (row < rowMax && (hers() || (turn === 'on' && screen.state === 'speaking'))) ||
      (thinkRow < thinkMax && thinkToo && turn === 'on' && !hers() && thinks()) ||
      (turns > 0 && !hers() && (turn === 'asked' || turn === 'none'))   // between her turn and his
      : thinkRow < thinkMax && still())));
  let thinkToo = false, speakerToo = false, row = 0, rowMax = 0, thinkRow = 0, thinkMax = 0;   // row: his cut-ins over her voice, thinkRow: those while she only thought; both since an answer of hers last played to its end (row also since his tap)
  const tune = (at: EarAt | null) => { cutIn?.reset(); cutIn = at ? makeCutIn(at, clock, hands) : null; thinkToo = at?.think === true; speakerToo = at?.speaker === true; rowMax = at?.rowMax ?? 0; thinkMax = at?.thinkMax ?? THINK_MAX; newer = undefined; };
  // where she is: the sentence that plays and the ms of it that have sounded
  const where = () => {
    const p = playing[0] ?? take.at(-1);                        // nothing plays: she is at the end of what she said last
    if (!p || p.id < 1) return undefined;
    if (!playing.length) return { id: p.id, ms: Math.round(take.filter((x) => x.id === p.id).reduce((ms, x) => ms + lengthMs(x), 0)) };
    const before = take.filter((x) => x.id === p.id && x.seq < p.seq).reduce((ms, x) => ms + lengthMs(x), 0);
    return { id: p.id, ms: Math.round(before + Math.min(lengthMs(p), Math.max(0, (heldAt ?? now()) - headAt))) };
  };
  const give = (p: Piece) => {
    if (p.id > 0 && firstAt === null) cutIn?.begins();
    if (!playing.length) headAt = heldAt ?? now();              // given while she is silent for him: it begins when she is back
    if (cutIn) loud.set(p, loudest(p.pcm, p.sampleRate));
    if (p.id > 0) firstAt ??= now();
    playing.push(p); take.push(p);
    o.sound.play(p);
  };
  const hands = {
    volume: (v: number) => o.sound.volume?.(v),
    pause: () => { heldAt = now(); o.sound.pause?.(); },
    resume: () => { if (heldAt !== null) headAt += now() - heldAt; heldAt = null; o.sound.resume?.(); },
    again: () => {
      const p = playing[0];
      if (!p || p.id < 1) return hands.resume();
      const all = [...take.filter((x) => x.id === p.id && x.seq < p.seq), ...playing];
      heldAt = null; playing = []; take = [];
      o.sound.halt();
      all.forEach(give);
    },
    ready: () => settle(),
    gain: () => { const r = quieter(); return r ? gainOf(own.get(r) ?? 0) : 1; },
    ask: (n: number, short: boolean, pcm: ArrayBuffer) => line.peek(n, short, pcm, where()),
    cut: () => {
      const at = where(), cut = { voice: true, live: true, ...(at ? { at } : {}) } as const;
      halt();
      if (!mine()) line.hush(cut);
      else if (line.stop(cut)) turn = 'stopped';
      if ((at?.ms ?? 0) > 0) row++; else thinkRow++;   // over her voice, or in a pause in the middle of his own thought
      linked = true;                                          // his turn follows on this line: her server ties the two together
      screen = { ...screen, state: 'idle' };
      settle();
    },
  };

  // 20 ms of his sound into his turn
  const say = (pcm: ArrayBuffer) => {
    if (!line.frame(pcm)) return false;
    sentN++; sent.push(pcm);
    if (sent.length > SENT_MS / FRAME_MS) sent.shift();
    return true;
  };
  const onSound = (e: SoundEvent) => {
    if (talk !== 'on') return;
    if (e.type === 'frame') {
      if (first && !line.hearing()) { if (mic && first.push(e.pcm) > FIRST_MS / FRAME_MS) first.shift(); return; }
      const w = watching();
      if (mic && !w && !line.hearing()) return settle();        // she talks again, from the loudspeaker: the microphone shuts
      if (w) { const p = playing[0]; cutIn!.frame(e.pcm, p ? loud.get(p) ?? 0 : 0, firstAt === null ? 0 : now() - firstAt); }
      else if (say(e.pcm)) cutIn?.past(e.pcm);
      return;
    }
    if (e.type === 'taken') return close(N8);
    if (e.type === 'out') { out = e.out; return settle(); }
    if (e.type === 'mic') { runs(e.report); return settle(); }
    if (e.type === 'away') { gone = e.on; if (gone) note = N13; else if (note === N13) note = ''; return settle(); }
    const i = playing.findIndex((p) => p.turn === e.turn && p.id === e.id && p.seq === e.seq);
    if (i < 0) return;   // a piece that was halted
    const p = playing[i], over = [p];
    if (e.type === 'dropped') { bad.add(p); take = take.filter((x) => x !== p); if (i > 0) return; }   // those before it have not played yet, and her side learns in order how far he has heard her
    playing.splice(i, 1);
    while (playing[0] && bad.has(playing[0])) over.push(playing.shift()!);
    headAt = heldAt ?? now();
    if (playing[0] && playing[0].id !== over.at(-1)!.id) take = take.filter((x) => x.id === playing[0].id || playing.includes(x));
    over.forEach((x) => line.played(x));
    settle();
  };

  function adoptServerId(oldId: string | null, serverId: string | undefined): string | null {
    if (!oldId || !serverId || oldId === serverId) return oldId;
    if (wipedIds.has(serverId)) {
      items = items.filter((item) => item.id !== oldId);
      if (turnHisId === oldId) turnHisId = null;
      if (turnHerId === oldId) turnHerId = null;
      if (lastHisId === oldId) { screen = { ...screen, his: '' }; lastHisId = null; }
      if (lastHerId === oldId) { screen = { ...screen, her: [] }; lastHerId = null; }
      return null;
    }
    const hadServer = items.some((item) => item.id === serverId);
    items = hadServer
      ? items.filter((item) => item.id !== oldId)
      : items.map((item) => (item.id === oldId ? { ...item, id: serverId } : item));
    if (turnHisId === oldId) turnHisId = serverId;
    if (turnHerId === oldId) turnHerId = serverId;
    if (lastHisId === oldId) lastHisId = serverId;
    if (lastHerId === oldId) lastHerId = serverId;
    return serverId;
  }

  const shown = () => (screen.state === 'idle' && playing.some((p) => p.id > 0) ? 'speaking' : screen.state);
  const draw = () => { if (!shut) o.show({ ...screen, state: first && !muted && turn === 'asked' && shown() === 'idle' ? 'listening' : shown(), note }); };
  const drawThread = () => {
    if (!shut) o.onThread?.({ items, more, loadingHistory, abilities, wayBack: wayBackState });
  };
  const halt = () => { take = []; heldAt = null; if (playing.length) { playing = []; o.sound.halt(); } };
  const mine = () => turn === 'asked' || turn === 'on';
  const his = () => turn === 'asked' || !!cutIn?.has();        // what the microphone has caught is his next turn's
  const rests = () => muted && !cutIn?.has();                  // no turn of his begins, but one that he has begun already
  const tidy = (text: string) => text.replace(/\s+/g, ' ').trim();   // as she says it back
  const stands = (text: string) => { screen = { ...screen, his: tidy(text), her: [] }; };
  const gives = (text: string) => { screen = { ...screen, his: '' }; if (!shut) o.onRestoreText?.(text); };
  const restorePending = () => {
    if (pending === null) return;
    const unsent = pending;
    pending = null;
    gives(unsent);
  };

  const typed = { mode: 'here', out: 'unknown', ear: 'keyboard', tap: true } as const;   // tap: his whole text, not its first 500 characters

  // after each change: the microphone gate, the next start, the patience, the screen
  function gate() {
    const hear = talk === 'on' && (line.hearing() || watching() || (!!first && !quick && !muted && !gone && turn === 'asked' && pending === null));
    if (hear !== mic) { mic = hear; o.sound.mic(hear); if (!hear && talk === 'on' && !(muted && his())) cutIn?.reset(); }   // shut: a sound of his that had begun is over
  }
  function settle() {
    gate();
    if (talk === 'on' && !gone && (!rests() || pending !== null) && turn === 'none' && !playing.length && !retry && (cutIn?.yours() ?? true) &&
      line.start({ mode: 'here', timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, out, ear: 'keyboard', rate: RATE, cutIn: linked && !!cutIn?.has(), ...(named ? { named } : {}) })) {
      turn = 'asked';
      if (!linked && firstAt !== null) row = thinkRow = 0;                 // her answer before this one was heard to its end
      spoke = firstAt !== null; letters = 'no';
      cutTurn = !!cutIn?.has(); linked = false; firstAt = null; take = [];
      turnOrigin = 'spoken';
      turnHisId = null;
      turnHerId = null;
      if (first) gate();
    } else if (talk === 'off' && turn === 'none' && pending !== null && !retry &&
      line.start({ ...typed, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone })) {
      turn = 'asked';
      turnOrigin = 'typed';
      turnHisId = null;
      turnHerId = null;
    }
    const waits =
      (talk === 'on' && !gone && turn !== 'on' && !playing.length && !(rests() && turn === 'none' && pending === null)) ||
      (talk === 'off' && (pending !== null || turn === 'stopped'));   // for her line to open, for a start to be taken, or for a stopped standalone turn's done
    if (waits && !patience) {
      patience = clock(PATIENCE_MS, () => {
        patience = undefined;
        if (talk === 'on') {
          const stuck = turn === 'stopped';
          close(note === N2 ? N2 : doorNote || (pending === null ? N11 : N19));
          if (stuck) line.cut();   // her end of the turn he stopped never came: only a new line takes a start again
          return;
        }
        retry?.(); retry = undefined;
        note = note === N2 ? N2 : doorNote || (pending === null ? N11 : N19);
        restorePending();
        if (turn === 'stopped' || turn === 'asked') { line.cut(); return; }
        draw();
      });
    }
    if (!waits && patience) { patience(); patience = undefined; }
    const quiet = talk === 'on' && rests() && turn === 'none' && !playing.length;
    if (quiet && !waiting) waiting = clock(MUTED_MS, () => { waiting = undefined; close(N12); });
    if (!quiet && waiting) { waiting(); waiting = undefined; }
    draw();
  }

  // the talk closes (T7, T9, T11 c, T12): a stop if a turn of it runs; her sound halts; idle at once; the sound given back
  function close(n: string) {
    if (talk === 'off') return;
    restorePending();                                         // his written line has not gone out: it is his again
    if (mine() && line.stop()) turn = 'stopped';
    sent = []; sentN = 0;
    if (talk === 'on') { unSound?.(); unSound = null; cutIn?.reset(); playing = []; take = []; heldAt = null; firstAt = null; linked = cutTurn = false; o.sound.awake?.(false); o.sound.close(); }   // an open that has not come back yet is closed when it comes (open)
    talk = 'off'; note = n; mic = false; muted = byPen = missed = gone = quick = false; first = null; letters = 'no'; failed = ''; fails = 0;
    retry?.(); retry = undefined;
    screen = { ...screen, state: 'idle' };
    settle();
  }

  let named: Called | null = null, sure = true, owes = false, held = false;   // named: the phone heard her name and began this talk; sure: her ear at home wrote it down too; owes: his thread was not asked for yet; held: her side keeps back what is his on this line, until it hears that he has unlocked the phone
  async function open(by: Called | null = null) {   // T1
    if (!front && !by) { kept = now(); return; }   // T10: a talk never opens while the app is not in front; the press acts when it is (PRESS_MS)
    if (o.canTalk && !o.canTalk()) { note = 'Finish or cancel the voice note before starting a talk.'; draw(); return; }
    retry?.(); retry = undefined;
    restorePending();
    named = by; sure = !by || by.sure === true;
    if (by?.locked) line.anew(); else frees();                // on a locked phone each talk has a line of its own, and nothing of his goes out on it
    talk = 'opening'; note = '';
    draw();
    if (opening) return;                   // Talk, End, Talk: the sound still opens for the first press, and this one takes it
    opening = true;
    const r = await o.sound.open(true);
    opening = false;
    if (talk !== 'opening') { if (r.ok) o.sound.close(); return; }   // End came while the sound opened
    if (!r.ok) {
      talk = 'off';
      note = r.why === 'microphone' ? N9 : r.why === 'busy' ? 'Finish or cancel the voice note before starting a talk.' : N10;
      draw();
      return;
    }
    talk = 'on'; out = r.out; clean = r.clean === true; turns = 0; busy = 0; row = thinkRow = 0;
    report = null;
    if (r.mic) runs(r.mic);
    o.sound.awake?.(true);                                    // a locked screen would shut the microphone for his cut-in
    unSound?.();
    unSound = o.sound.listen(onSound);
    if (turn === 'stopped') note = N2;   // her old answer still ends: the start waits for her done of it
    first = [];
    settle();
  }

  // her end of a turn: done, or an error
  function ended(e: Extract<TalkEvent, { type: 'done' | 'error' }>) {
    if (first) { first = []; quick = false; }                 // she did not take this turn
    const asked = mine(), lost = unheard;   // lost: it went out as she ended this turn, and she never had it
    let hisId = turnHisId;
    let herId = turnHerId;
    let threadChanged = false;
    if (e.hisLineId && hisId && e.hisLineId !== hisId) {
      hisId = adoptServerId(hisId, e.hisLineId);
      threadChanged = true;
    }
    const nextHerServerId = e.herLineId ?? e.lineId;
    if (nextHerServerId && herId && nextHerServerId !== herId) {
      herId = adoptServerId(herId, nextHerServerId);
      threadChanged = true;
    }
    turn = 'none';
    unheard = null;
    turnHisId = null;
    turnHerId = null;
    if (!asked) {
      if (threadChanged) drawThread();
      return;   // the end of a turn he stopped
    }
    if (herId) {
      const model = e.type === 'done' ? e.model : undefined;
      items = items.map((item) => (item.id === herId ? { ...item, pending: false, ...(model ? { model } : {}) } : item));
      threadChanged = true;
    }
    if (threadChanged) drawThread();
    screen = { ...screen, state: 'idle' };
    if (e.type === 'error') { sent = []; sentN = 0; }
    if (e.type === 'done') { pending = null; fails = 0; promised = e.deepPending === true; thinksOn ||= promised; return; }
    if (lost !== null) pending = lost;
    if (talk !== 'on') {
      if (e.code === 'busy' && pending !== null) {
        note = N2;
        retry = clock(Math.min(MAX_WAIT_MS, FIRST_WAIT_MS * 2 ** busy++), () => { retry = undefined; settle(); });
        return;
      }
      restorePending();
      note = e.code === 'busy' ? N2 : e.code === 'voice' ? '' : ERRORS[e.code] ?? N6;   // voice: a typed turn is silent anyway
      return;
    }
    if (e.code === 'empty' && (lost !== null ? !twice : cutTurn)) { twice = lost !== null; cutTurn = false; return; }   // a noise stopped her: she listens on; or her ear was shut before he said a word: the talk waits
    if (e.code === 'empty' && gone) return;                   // his phone gave no sound of his: that is not his quiet
    if (e.code === 'empty' || e.code === 'plan_limit' || (e.code !== 'busy' && ++fails >= FAILS)) return close(!sure ? '' : e.code !== 'empty' ? ERRORS[e.code] ?? N6 : mind ? '' : turns > 1 ? N12 : N1);
    if (e.code !== 'busy') failed = ERRORS[e.code] ?? N6;
    note = e.code === 'busy' ? N2 : failed;   // T9: the start goes out again after the growing wait
    retry = clock(Math.min(MAX_WAIT_MS, FIRST_WAIT_MS * 2 ** (e.code === 'busy' ? busy++ : fails - 1)), () => { retry = undefined; settle(); });
  }

  // the newest of his thread, at each new line. Not on a phone that somebody else may have called her on: it is asked for when he has unlocked it
  function asksThread() {
    owes = named?.locked === true;
    loadingHistory = !owes && line.need({ type: 'history', limit: historyLimit });
    historySync = loadingHistory ? 'latest' : 'none';
    drawThread();
  }
  // he has unlocked the phone: from here on it is his own. Her side hears it on each line that began locked, also when that talk is over by then, or when the line opens only now
  const isHis = () => { if (named) named = { locked: false }; frees(); if (owes) asksThread(); };
  const frees = () => { if (held && !named?.locked && line.need({ type: 'unlocked' })) held = false; };

  function handleNeed(e: NeedFromHer) {
    if (e.type === 'hello') {
      abilities = [...e.abilities];
      frees();
      asksThread();
    } else if (e.type === 'history') {
      const isLatest = historySync === 'latest';
      historySync = 'none';
      const hadOlder =
        isLatest &&
        e.lines.length > 0 &&
        items.some((item) => !isProvisionalLiveId(item.id) && !item.id.startsWith('job-') && item.at < e.lines[0].at) &&
        e.lines.some((line) => items.some((item) => item.id === line.id));
      items = mergeHistory(items, e.lines, wipedIds, { replaceProvisional: isLatest, resetOnGap: isLatest });
      more = hadOlder ? more : e.more;
      loadingHistory = false;
      if (waitsToTell(items)) thinksOn = false;                             // it came while no line was open
      drawThread();
    } else if (e.type === 'wipe') {
      if (e.lines === 'all') {
        for (const item of items) wipedIds.add(item.id);
        items = [];
        screen = { ...screen, his: '', her: [] };
        turnHisId = null;
        turnHerId = null;
        lastHisId = null;
        lastHerId = null;
      } else {
        const knownServerIds = new Set(items.filter((item) => !isProvisionalLiveId(item.id)).map((item) => item.id));
        const unmatched = e.lines.some((id) => !knownServerIds.has(id));
        const hasProvisional = items.some((item) => isProvisionalLiveId(item.id));
        for (const id of e.lines) wipedIds.add(id);
        const beforeWipe = items;
        items = applyWipe(items, e.lines);
        const keptIds = new Set(items.map((item) => item.id));
        for (const item of beforeWipe) if (!keptIds.has(item.id)) wipedIds.add(item.id);
        if (lastHisId && e.lines.includes(lastHisId)) { screen = { ...screen, his: '' }; if (turnHisId === lastHisId) turnHisId = null; lastHisId = null; }
        if (lastHerId && e.lines.includes(lastHerId)) { screen = { ...screen, her: [] }; if (turnHerId === lastHerId) turnHerId = null; lastHerId = null; }
        if (unmatched && hasProvisional) {
          // Targeted wipe could refer to a live turn that has no server ID yet: drop provisional turns before acking
          // `dropped`, and request fresh history so surviving lines return with authoritative server IDs.
          items = items.filter((item) => !isProvisionalLiveId(item.id));
          if (lastHisId && isProvisionalLiveId(lastHisId)) { screen = { ...screen, his: '' }; if (turnHisId === lastHisId) turnHisId = null; lastHisId = null; }
          if (lastHerId && isProvisionalLiveId(lastHerId)) { screen = { ...screen, her: [] }; if (turnHerId === lastHerId) turnHerId = null; lastHerId = null; }
          if (line.need({ type: 'history', limit: historyLimit })) {
            loadingHistory = true;
            historySync = 'latest';
          }
        }
      }
      line.need({ type: 'dropped', id: e.id });
      drawThread();
    } else if (e.type === 'late') {
      thinksOn = false;
      items = [...items, { id: `late-${++liveSeq}`, who: 'her', text: e.text, at: now(), origin: 'late' }];
      drawThread();
    } else if (e.type === 'job') {
      const resultId = e.lineId ?? `job-result-${e.id}`;
      items = items.map((item) => (
        (item.jobId === e.id || (e.key && item.id === `job-${e.key}`)) && item.who === 'his'
          ? { ...item, jobId: e.id, jobStatus: e.status }
          : item
      ));
      if (!wipedIds.has(resultId) && !items.some((item) => item.id === resultId)) {
        items = [
          ...items,
          {
            id: resultId,
            who: 'her',
            text: e.summary,
            at: e.at ?? now(),
            origin: 'job',
            jobId: e.id,
            jobStatus: e.status,
          },
        ];
      }
      drawThread();
    }
    o.onNeed?.(e);
  }

  let gap: (() => void) | undefined, noWire = false;
  const wired = (away: boolean) => {
    noWire = away; gap?.(); gap = undefined;
    const look = () => { gap = clock(GAP_MS, () => { if (talk === 'on' && !playing.length && !gone) { note = N7; settle(); } else look(); }); };
    if (away) look(); else if (note === N7) { note = gone ? N13 : failed; settle(); }
  };
  const line = makeTalkLine({ ...o.door, connect: steady(o.connect, { clock, now, tells: wired }), away: () => noWire, locked: () => named?.locked === true, clock, on: (e) => {
    if (e.type === 'hello' || e.type === 'ask' || e.type === 'record' || e.type === 'late' || e.type === 'history' || e.type === 'wipe' || e.type === 'job' || e.type === 'holds' || e.type === 'reminders') {
      handleNeed(e);
      if (e.type === 'wipe') settle();
      return;
    }
    if (e.type === 'ear') {                                   // her numbers for his cut-in, first on each line; null: none, as before
      if (cutIn?.has() || (!cutIn && playing.length)) newer = e.at;   // on a line that dropped he has the floor: his turn takes his sound first; or her answer still plays, and this line does not know it
      else tune(e.at);
      asks = !!e.roads;
      o.sound.roads?.(e.roads ?? null);
      if (asks && talk === 'on' && report) line.mic(report);  // a new line knows nothing of it yet
      return settle();
    }
    if (e.type === 'peek') return cutIn?.answer(e.n, e.say);
    if (e.type === 'sound') {
      if (letters === 'due' && e.seq === 1 && (!byPen || turnHerId)) letters = byPen ? 'on' : 'no';   // where a line of hers begins: her answer over his open line, or his line has gone and he talks again, and so does she. A wait line is no part of her answer, and no half of one sounds
      if (talk === 'on' && letters === 'no') give(e);
      else if (mine()) line.played(e);   // a typed turn is silent: he reads her words, and her brain must not think that they never reached him
    }
    else if (e.type === 'open') {
      screen = step(screen, e);
      shutOut = null; doorNote = ''; held = e.locked === true;
      if (note === N16 || note === N17 || note === N18 || (note === N7 && rests())) note = '';   // N7: else her next listening takes it away
    }
    else if (e.type === 'closed') {   // T11 b: nothing of the cut turn is reported (the core); the start goes out again when it opens
      screen = step(screen, e);
      const was = mine(), back = was && unheard !== null;
      if (back) gives(unheard!);                        // it may not have reached her: his text goes back to the field
      unheard = null;
      turn = 'none'; held = false;
      items = items.map((item) => (item.pending ? { ...item, pending: false } : item));   // the turn is cut: her history has the whole of it
      turnHisId = null;
      turnHerId = null;
      historySync = 'none';
      retry?.(); retry = undefined;
      if (loadingHistory) { loadingHistory = false; drawThread(); }
      if (shutOut !== null) shutOut++;
      doorNote = shutOut !== null && e.refused ? N18 : (shutOut ?? 0) > 1 || (e.retryMs === null && !shut && !e.opened) ? N17 : '';
      linked = false; firstAt = null; sent = []; sentN = 0;
      if (talk !== 'on') tune(null);
      if (talk === 'on') { const begun = cutIn?.begun() === true; if (cutIn?.hold()) { newer = null; halt(); } else { if (begun) { missed = true; halt(); } tune(null); } note = doorNote || (gone ? N13 : N7); }   // what is here of her answer plays to its end, unless he has the floor or has begun to speak
      else if (pending !== null) note = doorNote || N7;
      else if (was) note = back ? N19 : N11;
      else if (doorNote) note = doorNote;
    }
    else if (e.type === 'done' || e.type === 'error') ended(e);
    else if (e.type !== 'too-big' && mine()) {
      screen = step(screen, e);
      if (e.type === 'state' && e.state === 'listening' && turn === 'asked') {
        turn = 'on'; promised = false; if (talk === 'on') turns++; busy = 0; note = gone ? N13 : missed ? N14 : failed;
        if (talk === 'on') { const his = cutIn?.take() ?? []; if (his.length && spoke) cutTurn = true; sent = []; sentN = 0; if (pending === null) first?.forEach(say); first = null; his.forEach(say); if (newer !== undefined) tune(newer); }   // his cut-in, or a sound that began before his turn: from its first word
        if (muted && pending === null) shutEar();                            // this turn had been asked for before he shut her ear
        else if (quick && pending === null) line.end();                      // and he was done before she listened
        since = now(); mind = quick; quick = false;
        turnHisId = null;
        turnHerId = null;
        turnBefore = lastHisId ?? turnBefore;
        lastHisId = null;
        lastHerId = null;
        if (pending !== null) {
          const text = pending; pending = null;
          turnOrigin = 'typed';
          if (line.final(text)) { unheard = text; stands(text); }
          else {
            gives(text);
            if (line.stop()) turn = 'stopped';
            screen = { ...screen, state: 'idle' };
          }
        } else {
          turnOrigin = 'spoken';
        }
      } else if (e.type === 'heard') {
        const other = talk === 'on' && unheard !== null && tidy(e.text) !== tidy(unheard) ? unheard : null;   // his line crossed the words that she had just heard: it is his again
        unheard = null;
        // the phone misheard, or somebody on TV has a name like hers: it is over before she says a word
        if (talk === 'on' && !sure) { sure = true; if (!saysName(e.text, o.name ?? '')) { close(''); return draw(); } }
        if (e.text) o.onHeard?.();
        const road = quieter();                               // a typed line is heard too: the sound of that turn is the room's, not his voice
        if (talk === 'on' && road && turnOrigin === 'spoken') own.set(road, learn(own.get(road) ?? 0, sent));
        if (talk === 'on' && typeof e.upTo === 'number' && e.upTo >= 0 && watching()) cutIn?.since(sent.slice(Math.max(0, Math.floor(e.upTo / FRAME_MS) - (sentN - sent.length))));
        sent = [];
        if (missed || failed) { missed = false; failed = ''; note = ''; }
        if (e.cut) note = N14;
        if (other !== null) { note = N2; if (!shut) o.onRestoreText?.(other); }
        const serverId = typeof e.lineId === 'string' && e.lineId ? e.lineId : null;
        const id = serverId ?? ((e.again && turnBefore) || `live-${++liveSeq}`);   // again: his words stand in the thread already
        if (wipedIds.has(id)) {
          screen = { ...screen, his: '' };
          turnHisId = null;
          lastHisId = null;
        } else {
          turnHisId = id;
          lastHisId = id;
          if (!items.some((item) => item.id === id)) {
            items = [...items, { id, who: 'his', text: e.text, at: now(), origin: turnOrigin }];
          }
          drawThread();
        }
      } else if (e.type === 'sentence' && !e.filler) {   // a wait line (filler) is heard and shown on the voice card, and is no part of her answer
        const serverId = typeof e.lineId === 'string' && e.lineId ? e.lineId : null;
        if (!turnHerId) {
          const id = serverId ?? `live-${++liveSeq}`;
          if (wipedIds.has(id)) {
            screen = { ...screen, her: [] };
            turnHerId = null;
            lastHerId = null;
          } else {
            turnHerId = id;
            lastHerId = id;
            if (!items.some((item) => item.id === id)) {
              items = [...items, { id, who: 'her', text: e.text, at: now(), origin: turnOrigin, pending: true }];
            }
            drawThread();
          }
        } else {
          if (serverId && serverId !== turnHerId) {
            turnHerId = adoptServerId(turnHerId, serverId);
          }
          if (turnHerId && !wipedIds.has(turnHerId)) {
            const id = turnHerId;
            items = items.map((item) => (item.id === id ? { ...item, text: `${item.text} ${e.text}` } : item));
          }
          drawThread();
        }
      }   // T13
    }
    settle();
  } });

  // Talk (and a press from outside, T14)
  const shutEar = () => { cutTurn = true; if (line.end() && byPen) letters = 'due'; };   // his turn ends; if he had said nothing yet, her "empty" closes nothing
  function hears(on: boolean) {                            // his strike and his pen shut her ear in one way: what he has said by then is his turn
    muted = !on;
    if (!on && !his()) { if (cutIn?.begun()) { missed = true; note = N14; } cutIn?.reset(); }
    if (!on && talk === 'on' && shown() === 'listening') shutEar();
    settle();
  }
  function press(): Promise<void> | void {
    if (talk === 'off') return open();
    if (talk !== 'on') return;
    if (muted) { muted = byPen = false; if ((turn === 'none' || first) && !playing.length) return settle(); }
    if (first && turn === 'asked') { quick = true; return settle(); }   // done before she listened
    const is = shown();
    if (is === 'listening') { mind = now() - since < MIND_MS; line.end(); return settle(); }   // T3
    if (is !== 'thinking' && is !== 'speaking') return;
    halt();   // T8: he talks over her
    cutIn?.reset(); row = 0;
    if (!mine()) { if (!promised) line.hush(); }   // her done came before: she learns how far her sound got, unless that would end the thinking she has just promised
    else if (line.stop()) { turn = 'stopped'; note = N2; }
    screen = { ...screen, state: 'idle' };
    settle();
  }
  // Send does nothing now: his text stays in the field, and the note says why. Where it says so already it goes for a moment and comes anew: else his second touch looks dead
  const refuse = (why: string) => {
    const again = note === why;
    note = again ? '' : why; draw();
    if (again) clock(ANEW_MS, () => { if (note === '') { note = why; draw(); } });
    return false;
  };
  const ends = () => { if (!mine() && !promised) line.hush(); close(''); };   // T7: no note. A stop would end the thinking she has just promised
  // a press that leaves the phone locked, in his pocket: it begins a talk, and the next one ends it
  const unOutside = o.outside.listen((by) => { if (!by) void press(); else if (talk === 'off') void open(by); else ends(); });
  line.open();
  if (o.outside.take()) void press();

  return {
    talk: press,
    // the phone heard her name (sound/hark.ts). Only where no talk is open; the rest of his sentence comes with the sound
    called(by: Called) { if (talk === 'off') void open(by); },
    unlocked: isHis,
    // T4 + one mind: inside a talk, the final of ear "keyboard" on the turn in which she listens, or on her next one (see the head);
    // with no voice talk open, starts a single silent turn on the same /companion/voice line without opening the mic
    send(text: string) {
      if (talk === 'on') {
        if (text.replace(/\s+/g, ' ').trim().length > MAX_TEXT) return refuse(N15);
        if (screen.line !== 'open') return refuse(N16);
        if (line.hearing()) { if (!line.final(text)) return false; unheard = text; turnOrigin = 'typed'; }
        else if (letters !== 'no' && turn === 'on' && line.stop()) { turn = 'stopped'; pending = text; }   // his line goes on where he took the pen: her letters to the first half of it end
        else if (turn === 'on' || playing.length || pending !== null) return refuse(N2);
        else pending = text;
        twice = false;
        stands(text);
        settle();
        return true;
      }
      if (talk !== 'off' || !text.trim()) return false;
      if (turn !== 'none') return refuse(N2);
      if (new TextEncoder().encode(JSON.stringify({ type: 'heard', text, final: true, ear: 'keyboard' })).length > MAX_FRAME) return false;
      if (!line.start({ ...typed, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone })) return refuse(screen.line === 'open' ? N2 : N16);
      retry?.(); retry = undefined;
      busy = 0;
      turn = 'asked';
      turnOrigin = 'typed';
      pending = text;
      note = '';
      stands(text);
      settle();
      return true;
    },
    // row 12: request an older page of history before the oldest history line currently in memory
    loadEarlier() {
      const before = oldestHistoryId(items);
      if (!more || loadingHistory || !before) return false;
      if (!line.need({ type: 'history', before, limit: historyLimit })) return false;
      loadingHistory = true;
      historySync = 'earlier';
      drawThread();
      return true;
    },
    // row 9, guard (a): trigger POST /companion/way-back regardless of her abilities list
    async wayBack() {
      wayBackState = { status: 'sending', detail: 'Sending way back...' };
      drawThread();
      const res = await callWayBack(o.door, o.fetch);
      wayBackState = res;
      drawThread();
      return res;
    },
    // send a needs-protocol frame (e.g., yes/no/history/dropped) over the same /companion/voice line
    sendNeed: (j: NeedToHer) => line.need(j),
    isVoiceOpen: () => talk !== 'off',
    isLocked: () => talk !== 'off' && named?.locked === true,      // she says nothing by herself there
    // her ear: shut, nothing of his is sent and nothing of his is waited for, until it opens again
    mute(on: boolean) { if (talk === 'on' && on !== muted) hears(!on); },
    isMuted: () => muted,
    // his writing line is open, or gone (see the head)
    writing(on: boolean) {
      if (on ? talk === 'off' || muted : !byPen) return;
      byPen = on;
      hears(!on);
    },
    thinksOn: () => thinksOn,
    holds: () => sent.length + (cutIn?.holds() ?? 0),            // frames of his sound in memory: none once the talk is over
    // append or update an in-memory thread entry (e.g., a tossed job or its returned result)
    appendItem(item: ThreadItem) {
      if (wipedIds.has(item.id)) return;
      if (items.some((x) => x.id === item.id)) {
        items = items.map((x) => (x.id === item.id ? { ...x, ...item } : x));
      } else {
        items = [...items, item];
      }
      drawThread();
    },
    updateJobItem(jobId: string, patch: Partial<ThreadItem>) {
      let changed = false;
      items = items.map((item) => {
        if (item.jobId !== jobId) return item;
        changed = true;
        return { ...item, ...patch };
      });
      if (changed) drawThread();
    },
    end() {
      if (talk !== 'off') return ends();
      retry?.(); retry = undefined;
      restorePending();
      if (mine() && line.stop()) turn = 'stopped';
      note = '';
      screen = { ...screen, state: 'idle' };
      settle();
    },
    // T10: the app came to the front or left it; an open talk goes on either way
    front(on: boolean) {
      front = on;
      if (on) isHis();                                                      // nobody gets in here without unlocking the phone
      if (!on && !o.behind && cutIn && !cutIn.has()) cutIn.reset();   // she talks on, with the microphone closed
      if (talk === 'on') settle();
      if (on) { line.wake(); if (gone) o.sound.wake?.(); }
      if (on && kept !== null) { const soon = now() - kept <= PRESS_MS; kept = null; if (soon) void press(); }
    },
    // the app goes: the talk and the line close, nothing more is drawn
    close() {
      retry?.(); retry = undefined;
      patience?.(); patience = undefined;
      restorePending();
      shut = true;
      if (talk !== 'off') close('');
      else if (mine() && line.stop()) turn = 'stopped';
      unSound?.(); unSound = null; unOutside(); line.close();
    },
  };
}
export type Talk = ReturnType<typeof makeTalk>;
