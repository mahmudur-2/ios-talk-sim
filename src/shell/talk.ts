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
import type { Sound, SoundEvent } from '../sound/port.ts';
import { MAX_FRAME, MAX_TEXT } from '../talk/lines.ts';
import type { ErrorCode, Out } from '../talk/lines.ts';
import type { NeedFromHer, NeedToHer } from '../talk/needs.ts';
import { FIRST_WAIT_MS, MAX_WAIT_MS, makeTalkLine, realClock } from '../talk/talk-line.ts';
import type { Clock, Connect, Piece, TalkEvent } from '../talk/talk-line.ts';
import { FIRST, step } from './shell.ts';
import type { Door, Screen } from './shell.ts';
import { FIRST_WAY_BACK, HISTORY_PAGE, applyWipe, callWayBack, isProvisionalLiveId, mergeHistory, oldestHistoryId } from './thread.ts';
import type { ThreadItem, ThreadView, TurnOrigin, WayBackFetch, WayBackState } from './thread.ts';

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
export const N9 = "The microphone is off for this app. Turn it on in the iPhone's Settings.";
export const N10 = "The phone's sound did not start. Tap Talk and try again.";
export const N11 = 'The voice line dropped. Tap Talk again.';
export const N12 = 'I heard nothing more. The talk is closed.';
export const N13 = 'Your earbuds went away. Tap Talk to go on.';
export const N14 = 'She did not get the end of that. Say or type the rest again.';
export const N15 = 'This is too long to send inside a talk. Press End, then Send.';
export const N16 = 'The line to her is closed. Your text is still here: press Send again in a moment.';
export const N17 = 'Her door did not open. Check your internet, then her address in Settings.';
export const N18 = 'Her door refused this phone. Check the two parts of the key in Settings.';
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
  canTalk?: () => boolean;
  clock?: Clock;
  now?: () => number;
  historyLimit?: number;
  fetch?: WayBackFetch;
  front?: boolean;
}) {
  const clock = o.clock ?? realClock;
  const now = o.now ?? Date.now;
  const historyLimit = o.historyLimit ?? HISTORY_PAGE;
  let screen = FIRST, note = '', out: Out = 'unknown', playing: Piece[] = [];
  let talk: 'off' | 'opening' | 'on' = 'off', opening = false, front = o.front ?? true, kept = false, shut = false, mic = false;
  // the turn as the talk sees it: none; asked (a start went out); on (she listened); stopped (he stopped it, her done is awaited)
  let turn: 'none' | 'asked' | 'on' | 'stopped' = 'none', turns = 0, busy = 0;
  let shutOut: number | null = 0, doorNote = '';   // the tries so far in which her door did not open (null: it has opened once, so the address is right), and what to tell him about it
  let unheard: string | null = null;   // a typed line that went out and that she has not said back yet
  let pending: string | null = null;   // a typed line waiting for her listening when sent with no voice talk open
  let retry: (() => void) | undefined, patience: (() => void) | undefined;
  // unified thread state (memory only per guard (b): history, live typed/spoken turns, wipes, abilities, way-back)
  let items: ThreadItem[] = [], more = false, loadingHistory = false, historySync: 'none' | 'latest' | 'earlier' = 'none';
  let abilities: string[] | null = null, wayBackState: WayBackState = FIRST_WAY_BACK;
  const wipedIds = new Set<string>();
  let liveSeq = 0, turnOrigin: TurnOrigin = 'spoken';
  let turnHisId: string | null = null, turnHerId: string | null = null;
  let lastHisId: string | null = null, lastHerId: string | null = null;
  let unSound: (() => void) | null = null;

  const onSound = (e: SoundEvent) => {
    if (talk !== 'on') return;
    if (e.type === 'frame') { line.frame(e.pcm); return; }
    if (e.type === 'taken') return close(N8);
    if (e.type === 'out') { out = e.out; if (e.lost) close(N13); return; }
    const i = playing.findIndex((p) => p.turn === e.turn && p.id === e.id && p.seq === e.seq);
    if (i < 0) return;   // a piece that was halted
    const [p] = playing.splice(i, 1);
    if (e.type === 'ended') line.played(p);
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
  const draw = () => { if (!shut) o.show({ ...screen, state: shown(), note }); };
  const drawThread = () => {
    if (!shut) o.onThread?.({ items, more, loadingHistory, abilities, wayBack: wayBackState });
  };
  const halt = () => { if (playing.length) { playing = []; o.sound.halt(); } };
  const mine = () => turn === 'asked' || turn === 'on';
  const restorePending = () => {
    if (pending === null) return;
    const unsent = pending;
    pending = null;
    if (!shut) o.onRestoreText?.(unsent);
  };

  const typed = { mode: 'here', out: 'unknown', ear: 'keyboard', tap: true } as const;   // tap: his whole text, not its first 500 characters

  // after each change: the microphone gate, the next start, the patience, the screen
  function settle() {
    const hear = talk === 'on' && line.hearing();
    if (hear !== mic) { mic = hear; o.sound.mic(hear); }
    if (talk === 'on' && turn === 'none' && !playing.length && !retry &&
      line.start({ mode: 'here', timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, out, ear: 'keyboard', rate: RATE })) {
      turn = 'asked';
      turnOrigin = 'spoken';
      turnHisId = null;
      turnHerId = null;
    } else if (talk === 'off' && turn === 'none' && pending !== null && !retry &&
      line.start({ ...typed, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone })) {
      turn = 'asked';
      turnOrigin = 'typed';
      turnHisId = null;
      turnHerId = null;
    }
    const waits =
      (talk === 'on' && turn !== 'on' && !playing.length) ||
      (talk === 'off' && (pending !== null || turn === 'stopped'));   // for her line to open, for a start to be taken, or for a stopped standalone turn's done
    if (waits && !patience) {
      patience = clock(PATIENCE_MS, () => {
        patience = undefined;
        if (talk === 'on') {
          const stuck = turn === 'stopped';
          close(note === N2 ? N2 : doorNote || N11);
          if (stuck) line.cut();   // her end of the turn he stopped never came: only a new line takes a start again
          return;
        }
        retry?.(); retry = undefined;
        restorePending();
        if (turn === 'stopped' || turn === 'asked') {
          note = note === N2 ? N2 : doorNote || N11;
          line.cut();
          return;
        }
        note = note === N2 ? N2 : doorNote || N11;
        draw();
      });
    }
    if (!waits && patience) { patience(); patience = undefined; }
    draw();
  }

  // the talk closes (T7, T9, T11 c, T12): a stop if a turn of it runs; her sound halts; idle at once; the sound given back
  function close(n: string) {
    if (talk === 'off') return;
    if (mine() && line.stop()) turn = 'stopped';
    if (talk === 'on') { unSound?.(); unSound = null; playing = []; o.sound.close(); }   // an open that has not come back yet is closed when it comes (open)
    talk = 'off'; note = n; mic = false;
    retry?.(); retry = undefined;
    screen = { ...screen, state: 'idle' };
    settle();
  }

  async function open() {   // T1
    if (!front) { kept = true; return; }   // T10: a talk never opens while the app is not in front; the press acts when it is
    if (opening) return;
    if (o.canTalk && !o.canTalk()) { note = 'Finish or cancel the voice note before starting a talk.'; draw(); return; }
    retry?.(); retry = undefined;
    restorePending();
    talk = 'opening'; opening = true; note = '';
    draw();
    const r = await o.sound.open();
    opening = false;
    if (talk !== 'opening') { if (r.ok) o.sound.close(); return; }   // End came while the sound opened
    if (!r.ok) {
      talk = 'off';
      note = r.why === 'microphone' ? N9 : r.why === 'busy' ? 'Finish or cancel the voice note before starting a talk.' : N10;
      draw();
      return;
    }
    talk = 'on'; out = r.out; turns = 0; busy = 0;
    unSound?.();
    unSound = o.sound.listen(onSound);
    if (turn === 'stopped') note = N2;   // her old answer still ends: the start waits for her done of it
    settle();
  }

  // her end of a turn: done, or an error
  function ended(e: Extract<TalkEvent, { type: 'done' | 'error' }>) {
    const asked = mine();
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
    if (e.type === 'done') { pending = null; return; }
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
    pending = null;
    if (e.code !== 'busy') return close(e.code === 'empty' && turns > 1 ? N12 : ERRORS[e.code] ?? N6);
    note = N2;   // T9: busy: the start goes out again after the growing wait
    retry = clock(Math.min(MAX_WAIT_MS, FIRST_WAIT_MS * 2 ** busy++), () => { retry = undefined; settle(); });
  }

  function handleNeed(e: NeedFromHer) {
    if (e.type === 'hello') {
      abilities = [...e.abilities];
      if (line.need({ type: 'history', limit: historyLimit })) {
        loadingHistory = true;
        historySync = 'latest';
      } else {
        loadingHistory = false;
        historySync = 'none';
      }
      drawThread();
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

  const line = makeTalkLine({ ...o.door, connect: o.connect, clock, on: (e) => {
    if (e.type === 'hello' || e.type === 'ask' || e.type === 'record' || e.type === 'late' || e.type === 'history' || e.type === 'wipe' || e.type === 'job') {
      handleNeed(e);
      if (e.type === 'wipe') settle();
      return;
    }
    if (e.type === 'sound') {
      if (talk === 'on') { playing.push(e); o.sound.play(e); }
      else if (mine()) line.played(e);   // a typed turn is silent: he reads her words, and her brain must not think that they never reached him
    }
    else if (e.type === 'open') {
      screen = step(screen, e);
      shutOut = null; doorNote = '';
      if (note === N16 || note === N17 || note === N18) note = '';
    }
    else if (e.type === 'closed') {   // T11 b: nothing of the cut turn is reported (the core); the start goes out again when it opens
      screen = step(screen, e);
      const was = mine();
      if (unheard !== null && was && !shut) o.onRestoreText?.(unheard);   // it may not have reached her: his text goes back to the field
      unheard = null;
      turn = 'none';
      items = items.map((item) => (item.pending ? { ...item, pending: false } : item));   // the turn is cut: her history has the whole of it
      turnHisId = null;
      turnHerId = null;
      historySync = 'none';
      retry?.(); retry = undefined;
      if (loadingHistory) { loadingHistory = false; drawThread(); }
      if (shutOut !== null) shutOut++;
      doorNote = shutOut !== null && e.refused ? N18 : (shutOut ?? 0) > 1 || (e.retryMs === null && !shut && !e.opened) ? N17 : '';
      if (talk === 'on') { halt(); note = doorNote || N7; }
      else if (pending !== null) note = doorNote || N7;
      else if (was) note = N11;
      else if (doorNote) note = doorNote;
    }
    else if (e.type === 'done' || e.type === 'error') ended(e);
    else if (e.type !== 'too-big' && mine()) {
      screen = step(screen, e);
      if (e.type === 'state' && e.state === 'listening' && turn === 'asked') {
        turn = 'on'; if (talk === 'on') turns++; busy = 0; note = '';
        turnHisId = null;
        turnHerId = null;
        lastHisId = null;
        lastHerId = null;
        if (pending !== null) {
          const text = pending; pending = null;
          turnOrigin = 'typed';
          if (line.final(text)) unheard = text;
          else {
            if (!shut) o.onRestoreText?.(text);
            if (line.stop()) turn = 'stopped';
            screen = { ...screen, state: 'idle' };
          }
        } else {
          turnOrigin = 'spoken';
        }
      } else if (e.type === 'heard') {
        unheard = null;
        if (e.cut) note = N14;
        const serverId = typeof e.lineId === 'string' && e.lineId ? e.lineId : null;
        const id = serverId ?? `live-${++liveSeq}`;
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
  function press(): Promise<void> | void {
    if (talk === 'off') return open();
    if (talk !== 'on') return;
    const now = shown();
    if (now === 'listening') { line.end(); return settle(); }   // T3
    if (now !== 'thinking' && now !== 'speaking') return;
    halt();   // T8: he talks over her
    if (!mine()) line.hush();   // her done came before: she learns how far her sound got
    else if (line.stop()) { turn = 'stopped'; note = N2; }
    screen = { ...screen, state: 'idle' };
    settle();
  }
  // Send does nothing now: his text stays in the field, and the note says why
  const refuse = (why: string) => { note = why; draw(); return false; };
  const unOutside = o.outside.listen(() => void press());
  line.open();
  if (o.outside.take()) void press();

  return {
    talk: press,
    // T4 + one mind: inside a talk while she listens, sends the final of ear "keyboard" on the open turn;
    // with no voice talk open, starts a single silent turn on the same /companion/voice line without opening the mic
    send(text: string) {
      if (talk === 'on') {
        if (text.replace(/\s+/g, ' ').trim().length > MAX_TEXT) return refuse(N15);
        if (shown() !== 'listening') return refuse(screen.line === 'open' ? N2 : N16);
        if (!line.final(text)) return false;
        unheard = text;
        turnOrigin = 'typed';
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
      if (talk !== 'off') { if (!mine()) line.hush(); return close(''); }   // T7: no note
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
      if (on) line.wake();
      if (on && kept) { kept = false; void press(); }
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
