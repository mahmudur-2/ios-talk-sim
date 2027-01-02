// A stub of her door for the cloud: a small server on 127.0.0.1 that speaks her talk line (lines.ts: her contract "Voice socket"
// and "The door contract") with made-up sentences and made-up sound pieces, and counts `played` as her line does (a set of
// sentence ids). door.check.ts --stub runs
// the same door scenarios against it as against her real server code, so it cannot drift from the contract without a red test.
// - The line: /companion/voice with the subprotocol ae-voice and the two service-token headers equal to the made-up pair given at
//   start; anything else has its socket closed (as her gate does). A ping every 25 s; a frame over 64 KiB closes the line (1009).
//   Each try to open it is one log line: its path, the subprotocol, and whether each header matched (never a header's value).
// - His turn, two roads. Heard text (the app's own ear): a partial text starts nothing; the final text is his turn; no words: error
//   empty. His sound (binary frames): `end` after one frame or more is heard as H1 by her ear; `end` with no frame: error empty.
// - The first turn of a line (mode here) starts with her made-up start cue: audio id 0 and its piece, after her listening.
// - One turn at a time over all lines (busy). stop: idle at once, no sentence or sound of that turn after it; the turn ends at done.
// - Her answer: "slow" (any case) gives three sentences 1 s apart, anything else S1 and S2 in three sentence lines 0.3 s apart (her
//   brain says S2 in two parts). Her sound: pieces of 1 s, all of a sentence sent at once after its sentence line: 2 pieces for S1
//   of her normal answer, 20 (20 s) for the first sentence of her slow answer, 1 for each other sentence.
// - Step mode (for the cloud flow, which looks at the screen in steps): a turn does nothing by time. After his turn (her heard and
//   thinking) it waits, and each GET /go runs its next step: her normal answer (1) her three sentences with their sound, (2) done
//   and idle; her slow answer (1) to (3) one sentence each, (4) done and idle. GET /go answers 200 with the step it ran
//   ({"turn":1,"step":"sentences"}) once all of it is sent, 409 when no turn waits. A stop (or a closed line) drops the steps that
//   wait and ends the turn at once with its done (with /hold-done on, the done step stays and waits for /go).
// - The script of the flows (FLOWS-SLICE-1 section 5): GET /reset, /hear, /quiet, /fail, /deaf, /drop, /refuse, /busy, /brain, /holds, /hold-done,
//   /remind, /mark, /wait, /counts (the routes below). Each answers JSON; 409 when the thing asked cannot happen now (or never can).
// - POST /companion/way-back with the two token headers: his way back, as her server has it. It answers that it goes, and counts it.
// - POST /companion/toss with the two token headers: what he gives her, as her server takes it (a retry with the same key is not a second toss).
//   GET /counts shows each one: its kind, its name, his words with it, whether it is private, and how large it was; never what was in it.
// - GET /hello?list=talk,toss: her list of what she can do, to each open line at once and first on each later one (until /reset).
// - GET and POST /companion/brain with the same headers: who thinks for her, and his choice (brain-stub.ts). GET /brain?on=1: her first line names it from then on, and the
//   open lines hear so at once. /counts then also holds "brain": what he chose, each as it came.
// - GET /holds?on=1: her first line names `holds` from then on, and right behind it comes what she holds (held-stub.ts: seven made-up things, one of them a page); the open lines hear both at once. His
//   touch on a thing (`act`) is answered with the new list; /holds?no=<why>: the next one does nothing, and the thing says why. &none=1: she holds nothing; &draws=1: she has drawn something for him. GET /companion/thing/<id>/look.jpg and /page.html with the same headers:
//   the two files of the one that is a page, for as long as it stands in the list. /counts then also holds "holds": his touches, each as it came.
// - GET /companion/app/now and /companion/app/<sum> with the same headers: a newer program of the app's own screens, as app-renew.mjs makes it. GET /app?lays=<name>: the folder of that
//   name in STUB_APP lies there from now on (none: nothing does). /counts: "programs", how many of its files were fetched; "looks", how often the phone asked what lies there.
// - GET /remind?in=<seconds>&says=<words>&loud=1: the one reminder that is ahead of him; loud: he asked for an alarm. Her first line names `reminders` from then on, and the list comes right behind it; the open lines hear both at once.
//   /counts then also holds "rings": what the phone answered, each as it came. /wait?rings=: how many of those on the list it rings, by its last answer; loud=: how many of them as an alarm; shown=: how many it has shown him; due=: the reminders whose hour is five seconds over.
// - GET /counts: {"lines","refused","unanswered","busy","wayBacks","turns":[...]}, for each turn her sentence lines (made), the pieces of sound
//   it sent (the cue apart), the sentences reported played (her meaning: the ids of its played lines, each counted once), and
//   whether his stop (or a closed line) ended it; and badPlayed, cue, ended, ear, start, frames, wrongSize, late, afterMark (TurnCount).
//   A stop with no `played` is a dropped line to her, as her live switch stopCall has it: idle, and no done or error comes.
//   Her done and error carry made, sent (the sentences whose sound went out whole) and played.
// - With `needs` (off by default; nothing above changes without it) it also speaks the lines that her contract does not have yet
//   (needs.ts; docs/NEEDS-FROM-SERVER-new.md 9 to 13): her list of live abilities first on each line (GET /abilities?list=a,b sets
//   it); what comes of a toss (the job); her thread's history of made-up lines; the wipe's word
//   (GET /wipe?lines=l1,l2 or lines=all), sent to each open line and kept until the phone says dropped, so a phone that was not
//   connected gets it right after her list when it next connects. /counts then also holds "needs".
//   node src/talk/door-stub.ts <port> <client id> <client secret> [step] [needs]     (made-up values only)
/// <reference types="node" />
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import type { Duplex } from 'node:stream';
import { makeBrainStub } from './brain-stub.ts';
import { LOOK } from './held-look.ts';
import { makeHeldStub, PAGE } from './held-stub.ts';
import { MAX_FRAME, PROTOCOL } from './lines.ts';
import type { ErrorCode, FromHer, ToHer } from './lines.ts';
import type { HistoryLine, JobStatus, NeedFromHer, NeedToHer, Ring, TossKind, Why } from './needs.ts';

// the made-up words: his line on the sound road, the name of her ear, her sentences (her own tests' S1 and S2; S2 is 20 words)
export const H1 = 'how is the kiln', EAR = 'made-up-ear';
export const S1 = 'Two screens are left.', S2 = 'Then the last one waits for you, and after that the whole app is ready for the big screen tonight.';
// each sentence with its pieces of sound
export type Said = [text: string, pieces: number];
export const ANSWER: Said[] = [[S1, 2], [S2.split(' ').slice(0, 10).join(' '), 1], [S2.split(' ').slice(10).join(' '), 1]];
export const SLOW: Said[] = [[S1, 20], ['A second one.', 1], ['A third one.', 1]];
const GAP_MS = 300, SLOW_GAP_MS = 1000, WAIT_MS = 60_000;
export const FRAME_BYTES = 640;                        // 20 ms of his sound: 16 kHz, 16 bit, mono
const RATE = 24_000, PIECE = Buffer.alloc(2 * RATE);   // her sound: 1 s of a soft made-up tone, 16-bit mono
for (let i = 0; i < RATE; i++) PIECE.writeInt16LE(Math.round(2000 * Math.sin(i / 8)), 2 * i);
const CUE = PIECE.subarray(0, 2 * RATE / 5);           // her start cue: 0.2 s of it

export type TurnCount = {
  made: number; pieces: number; played: number; stopped: boolean;
  badPlayed: number;                                                   // played lines with an id below 1 or above made
  cue: boolean; ended: string | null; ear: string | null;              // ended: done or the error code; ear: sound or the ear of a heard text
  start: { rate: number | null; out: string | null; timeZone: string | null };
  frames: number; wrongSize: number;                                   // his sound frames; those not of 640 bytes
  late: number;                                                        // frames after the phone's own end or stop of the turn, or its first played
  afterMark: { frames: number; played: number };                       // what came after GET /mark
};
type Start = Extract<ToHer, { type: 'start' }>;
type Heard = Extract<ToHer, { type: 'heard' }>;
type Step = { name: string; run: () => void };
type Turn = { readonly listening: boolean; text(l: Heard): void; end(): void; stop(dropped?: boolean, left?: boolean): void; played(id: number): void; frame(bytes: number): void;
  hear(slow: boolean): void; quiet(): void; fail(code: string): void };
type Reply = [code: number, body: object];
const COUNTS = ['frames', 'framesAfterMark', 'played', 'playedAfterMark', 'turns', 'lines', 'programs', 'looks', 'rings', 'loud', 'shown', 'due'];
// with `needs`: her made-up thread (l1 to l7, his and hers in turn), the kinds of a toss and its size limit, the ask's default time
export const HISTORY: HistoryLine[] = Array.from({ length: 7 }, (_, i) => ({ id: `l${i + 1}`, who: i % 2 ? 'her' : 'his', text: `made-up line ${i + 1}`,
  at: Date.UTC(2026, 0, 1, 12, i), ...(i % 2 ? { model: 'made-up-model' } : {}) }));
const KINDS: TossKind[] = ['link', 'picture', 'ramble', 'text', 'file'], TOSS_MAX = 8 * 1024 * 1024, ASK_MS = 60_000;
export type NeedCounts = {
  abilities: string[]; noes: number;
  yes: { id: string; held: boolean; why?: Why }[];
  tosses: { id: string; kind: TossKind; from: string; words: string; name?: string; mime?: string; private?: true; bytes: number }[];
  wipes: { id: string; lines: string[] | 'all'; sent: number; dropped: boolean }[];   // sent: the open lines it went to at once
  pushTokens: string[];
  jobs: { id: string; status: JobStatus; lineId: string; summary: string; at: number }[];
};

export function makeStub({ clientId, clientSecret, step = false, needs = false, app, waitMs = WAIT_MS, log = () => {} }: { clientId: string; clientSecret: string; step?: boolean; needs?: boolean; app?: string; waitMs?: number; log?: (l: string) => void }) {
  const turns: TurnCount[] = [], asked: { text: string; heard: object; timeZone: string }[] = [];
  const open = new Map<Duplex, () => void>(), waiting = new Set<() => void>();   // open: each line and what closes it; waiting: the /wait not yet answered
  const c = { lines: 0, refused: 0, unanswered: 0, busy: 0, wayBacks: 0, programs: 0, looks: 0 };
  let holder: Turn | null = null, waits: Step[] = [];   // holder: the turn that holds her (busy); waits: in step mode, its steps that wait for GET /go
  let deaf = 0, refuse = false, busyOn = false, holdDone = false, marked = false, names = needs;   // names: each line hears first what she can do
  let brain = makeBrainStub(), brainOn = false, chose: unknown[] = [], lays = '';   // lays: the newer program that lies there
  let ahead: Ring[] | null = null, rings: Extract<NeedToHer, { type: 'reminders' }>[] = [];   // her reminders, and what the phone answered
  let held = makeHeldStub(), heldOn = false;
  // with `needs`: what each open line is told through; her asks; the lines that a wipe took; one counter for the ids it makes
  const fresh = (): NeedCounts => ({ abilities: ['talk'], noes: 0, yes: [], tosses: [], wipes: [], pushTokens: [], jobs: [] });
  const tell = new Map<Duplex, (j: NeedFromHer) => void>(), asks = new Map<string, { action: string; target: string; until: number; over: boolean }>();
  const wiped = new Set<string>(), keys = new Map<string, string>(), idKeys = new Map<string, string>();   // keys: client key -> id; idKeys: id -> client key
  const jobTimers = new Set<ReturnType<typeof setTimeout>>();
  let threadLines: HistoryLine[] = [...HISTORY], nextLine = HISTORY.length;
  let need = fresh(), made = 0;

  const finishJob = (id: string, status: JobStatus, summary: string): Reply => {
    if (!need.tosses.some((x) => x.id === id)) return no('unknown toss id');
    if (need.jobs.some((x) => x.id === id)) return no('job already finished');
    const at = Date.now(), lineId = `l${++nextLine}`, key = idKeys.get(id);
    const entry = { id, status, lineId, summary, at };
    need.jobs.push(entry);
    threadLines.push({ id: lineId, who: 'her', text: summary, at, model: 'made-up-model' });
    for (const say of tell.values()) say({ type: 'job', id, ...(key ? { key } : {}), status, lineId, summary, at });
    return [200, entry];
  };

  const no = (error: string): Reply => [409, { error }];
  const flag = (v: string | null) => (v === '1' ? true : v === '0' ? false : null);
  const listening = () => (holder?.listening ? holder : null);
  const hello = (): NeedFromHer => ({ type: 'hello', abilities: [...(names ? need.abilities : ['talk']), ...(brainOn ? ['brain'] : []), ...(heldOn ? ['holds'] : []), ...(ahead ? ['reminders'] : [])] });
  const holds = (): NeedFromHer => ({ type: 'holds', things: [...held.things()] });
  const greets = (say: (j: NeedFromHer) => void) => { say(hello()); if (heldOn) say(holds()); };   // what she holds comes right behind her hello, each time: a phone that has the one waits for the other
  const routes: Record<string, (q: URLSearchParams) => Reply | Promise<Reply>> = {
    '/counts': () => [200, { ...c, turns, ...(asks.size ? { asks: { yes: need.yes, noes: need.noes } } : {}), ...(chose.length ? { brain: chose } : {}), ...(held.acts().length ? { holds: held.acts() } : {}), ...(rings.length ? { rings } : {}), ...(needs ? { needs: need } : need.tosses.length ? { tosses: need.tosses } : {}) }],
    '/go': () => { const next = waits.shift(); if (!next) return no('no turn waits'); next.run(); return [200, { turn: turns.length, step: next.name }]; },
    '/reset': () => {
      holder = null; waits = []; deaf = 0; refuse = busyOn = holdDone = marked = brainOn = heldOn = false; names = needs;
      brain = makeBrainStub(); chose = []; lays = ''; held = makeHeldStub(); ahead = null; rings = [];
      for (const close of open.values()) close();
      turns.length = 0; asked.length = 0; Object.assign(c, { lines: 0, refused: 0, unanswered: 0, busy: 0, wayBacks: 0, programs: 0, looks: 0 });
      for (const timer of jobTimers) clearTimeout(timer);
      jobTimers.clear();
      need = fresh(); asks.clear(); wiped.clear(); keys.clear(); idKeys.clear();
      threadLines = [...HISTORY]; nextLine = HISTORY.length;
      return [200, {}];
    },
    '/hear': (q) => { const t = listening(); if (!t) return no('no turn listens'); t.hear(q.get('answer') === 'slow'); return [200, { turn: turns.length }]; },
    '/quiet': () => { const t = listening(); if (!t) return no('no turn listens'); t.quiet(); return [200, { turn: turns.length }]; },
    '/fail': (q) => {
      const t = listening(), code = q.get('code');
      if (!code) return no('no code');
      if (!t) return no('no turn listens');
      t.fail(code);
      return [200, { turn: turns.length, code }];
    },
    '/deaf': (q) => { const n = Number(q.get('starts')); if (!Number.isInteger(n) || n < 0) return no('starts: a whole number'); deaf = n; return [200, { starts: n }]; },
    '/drop': () => { const n = open.size; if (!n) return no('no line is open'); for (const s of open.keys()) s.destroy(); return [200, { dropped: n }]; },
    '/refuse': (q) => { const v = flag(q.get('on')); if (v === null) return no('on: 1 or 0'); refuse = v; return [200, { refuse }]; },
    '/busy': (q) => { const v = flag(q.get('on')); if (v === null) return no('on: 1 or 0'); busyOn = v; return [200, { busy: busyOn }]; },
    '/brain': (q) => { const v = flag(q.get('on')); if (v === null) return no('on: 1 or 0'); brainOn = v; for (const say of tell.values()) greets(say); return [200, { brain: v }]; },
    '/remind': (q) => {
      const s = Number(q.get('in')), says = q.get('says') ?? 'Time for the made-up thing.';
      if (!(s > 0)) return no('in: seconds');
      ahead = [{ id: `r${++made}`, at: Date.now() + s * 1000, title: 'Her', body: says, ...(q.get('loud') === '1' && { loud: true as const }) }];
      for (const say of tell.values()) { greets(say); say({ type: 'reminders', all: ahead }); }
      return [200, { id: ahead[0].id, at: ahead[0].at }];
    },
    '/holds': (q) => {
      const v = flag(q.get('on')), why = q.get('no');
      if (v === null && !why) return no('on: 1 or 0, or no=<why>');
      if (why) held.no(why);
      if (q.get('none') === '1') held.none();                                // she can hold things, and holds nothing yet
      if (q.get('draws') === '1') held.draws();                              // and now she has drawn something for him
      if (v !== null) { heldOn = v; for (const say of tell.values()) greets(say); }
      return [200, { holds: heldOn }];
    },
    '/hold-done': (q) => { const v = flag(q.get('on')); if (v === null) return no('on: 1 or 0'); holdDone = v; return [200, { holdDone }]; },
    '/mark': () => { marked = true; return [200, {}]; },
    // 200 when the count has reached n (frames and played: of turn t, else of the newest turn), 408 after waitMs
    '/app': (q) => { const v = q.get('lays') ?? ''; if (v !== 'none' && !(app && /^[a-z]+$/.test(v) && fs.existsSync(`${app}/${v}/now.json`))) return no('lays: a folder of STUB_APP, or none'); lays = v === 'none' ? '' : v; return [200, { lays: v }]; },
    '/wait': (q) => {
      const name = COUNTS.find((k) => q.has(k)), n = Number(name && q.get(name)), t = q.has('turn') ? Number(q.get('turn')) : null;
      if (!name || !Number.isInteger(n) || (t !== null && !(Number.isInteger(t) && t >= 1))) return no(`one of ${COUNTS.join(', ')}=<n>, and turn=<t> or none`);
      const value = () => {
        if (name === 'turns') return turns.length;
        if (name === 'lines' || name === 'programs' || name === 'looks') return c[name];
        if (name === 'rings') return rings.at(-1)?.rings.filter((id) => ahead?.some((r) => r.id === id)).length ?? 0;
        if (name === 'loud') return rings.at(-1)?.loud?.length ?? 0;
        if (name === 'shown') return rings.at(-1)?.shown?.length ?? 0;
        if (name === 'due') return (ahead ?? []).filter((r) => Date.now() - r.at > 5000).length;
        const x = turns[(t ?? turns.length) - 1];
        return !x ? 0 : name === 'frames' ? x.frames : name === 'played' ? x.played : name === 'framesAfterMark' ? x.afterMark.frames : x.afterMark.played;
      };
      return new Promise<Reply>((ok) => {
        const end = Date.now() + waitMs, timer = setInterval(() => tick(), 20);
        const done = (r: Reply) => { clearInterval(timer); waiting.delete(stop); ok(r); }, stop = () => done(no('the stub closed'));
        const tick = () => { const v = value(); if (v >= n) done([200, { [name]: v }]); else if (Date.now() >= end) done([408, { error: `${name} is ${v}, not ${n}` }]); };
        waiting.add(stop);
        tick();
      });
    },
  };
  // her ask for his yes and her record of it: her server speaks them since Dec 29 (GET /ask?action=&target=&kind=&ms=)
  routes['/ask'] = (q) => {
    const action = q.get('action'), target = q.get('target'), ms = q.has('ms') ? Number(q.get('ms')) : ASK_MS;
    if (!action || !target || !Number.isFinite(ms)) return no('action=, target=, and ms=<n> or none');
    if (!tell.size) return no('no line is open');
    const id = `a${++made}`, until = Date.now() + ms;
    asks.set(id, { action, target, until, over: false });
    for (const say of tell.values()) say({ type: 'ask', id, action, target, kind: q.get('kind') ?? 'made-up', until });
    return [200, { id }];
  };
  routes['/hello'] = (q) => {
    need.abilities = (q.get('list') ?? '').split(',').filter(Boolean); names = true;
    for (const say of tell.values()) greets(say);
    return [200, { abilities: need.abilities, lines: tell.size }];
  };
  if (needs) {
    routes['/abilities'] = (q) => { need.abilities = (q.get('list') ?? '').split(',').filter(Boolean); return [200, { abilities: need.abilities }]; };
    routes['/wipe'] = (q) => {
      const l = q.get('lines');
      if (!l) return no('lines=l1,l2 or lines=all');
      const lines: string[] | 'all' = l === 'all' ? 'all' : l.split(','), w = { id: `w${++made}`, lines, sent: tell.size, dropped: false };
      for (const x of lines === 'all' ? threadLines.map((h) => h.id) : lines) wiped.add(x);
      need.wipes.push(w);
      for (const say of tell.values()) say({ type: 'wipe', id: w.id, lines });
      return [200, { id: w.id, sent: w.sent }];
    };
    routes['/job'] = (q) => {
      const id = q.get('id');
      const status = (q.get('status') ?? 'done') as JobStatus;
      if (!id || (status !== 'done' && status !== 'failed')) return no('id=<toss id>, status=done|failed, summary=<text>');
      const tossItem = need.tosses.find((x) => x.id === id);
      if (!tossItem) return no('unknown toss id');
      const summary = q.get('summary')?.trim() || `Done with ${tossItem.kind}${tossItem.words ? `: ${tossItem.words}` : ''}`;
      return finishJob(id, status, summary);
    };
  }
  // POST /companion/toss: the token headers as on the line; JSON of needs.ts Toss; a key seen before is the same toss. Her server takes it since Jan 2
  function toss(req: http.IncomingMessage, res: http.ServerResponse) {
    const answer = (code: number, j: object) => { log(`toss: ${code} ${JSON.stringify(j)}`); res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(j)); };
    if (req.headers['cf-access-client-id'] !== clientId || req.headers['cf-access-client-secret'] !== clientSecret) { req.resume(); return answer(403, { error: 'refused' }); }
    const parts: Buffer[] = [];
    let size = 0;
    req.on('data', (d: Buffer) => { size += d.length; if (size <= TOSS_MAX) parts.push(d); });
    req.on('end', () => {
      if (size > TOSS_MAX) return answer(413, { error: 'too big' });
      let j: { key?: unknown; kind?: unknown; from?: unknown; words?: unknown; name?: unknown; mime?: unknown; private?: unknown; body?: unknown } = {};
      try { j = JSON.parse(Buffer.concat(parts).toString()) ?? {}; } catch {}
      const { key, kind, body } = j;
      if (typeof key !== 'string' || !key || !KINDS.includes(kind as TossKind) || typeof body !== 'string' || !body) return answer(400, { error: 'key, kind and body' });
      const had = keys.get(key);
      if (had) return answer(200, { ok: true, id: had });
      const id = `t${++made}`;
      keys.set(key, id);
      idKeys.set(id, key);
      const words = String(j.words ?? '');
      need.tosses.push({ id, kind: kind as TossKind, from: String(j.from ?? ''), words, ...(typeof j.name === 'string' && { name: j.name }), ...(typeof j.mime === 'string' && { mime: j.mime }), ...(j.private ? { private: true } : {}), bytes: body.length });
      if (needs && !step) {
        const timer = setTimeout(() => {
          jobTimers.delete(timer);
          if (!need.jobs.some((x) => x.id === id)) {
            finishJob(id, 'done', `Done with ${kind as TossKind}${words ? `: ${words}` : ''}`);
          }
        }, 250);
        jobTimers.add(timer);
      }
      answer(200, { ok: true, id });
    });
  }
  // POST/DELETE /companion/push (with `needs`): the token headers as on the line; JSON { platform: 'ios', token: '<hex>' }
  function pushToken(req: http.IncomingMessage, res: http.ServerResponse) {
    const answer = (code: number, j: object) => { log(`push: ${req.method} ${code} ${JSON.stringify(j)}`); res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(j)); };
    if (req.headers['cf-access-client-id'] !== clientId || req.headers['cf-access-client-secret'] !== clientSecret) { req.resume(); return answer(403, { error: 'refused' }); }
    const parts: Buffer[] = [];
    let size = 0;
    req.on('data', (d: Buffer) => { size += d.length; if (size <= 4096) parts.push(d); });
    req.on('end', () => {
      if (size > 4096) return answer(413, { error: 'too big' });
      let j: { platform?: unknown; token?: unknown } = {};
      try { j = JSON.parse(Buffer.concat(parts).toString()) ?? {}; } catch {}
      if (j.platform !== 'ios' || typeof j.token !== 'string' || !/^[0-9a-f]{32,512}$/i.test(j.token)) return answer(400, { error: 'platform and hex token' });
      const tok = j.token.toLowerCase();
      if (req.method === 'POST') {
        if (!need.pushTokens.includes(tok)) need.pushTokens.push(tok);
      } else {
        const i = need.pushTokens.indexOf(tok);
        if (i >= 0) need.pushTokens.splice(i, 1);
      }
      answer(200, { ok: true });
    });
  }
  // POST /companion/way-back: same two token headers; always there, whatever her abilities list says
  function wayBack(req: http.IncomingMessage, res: http.ServerResponse) {
    const answer = (code: number, j: object) => { log(`way-back: ${code} ${JSON.stringify(j)}`); res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(j)); };
    req.resume();
    if (req.headers['cf-access-client-id'] !== clientId || req.headers['cf-access-client-secret'] !== clientSecret) return answer(403, { error: 'refused' });
    c.wayBacks++;
    answer(200, { ok: true, rolledBack: true });
  }
  // GET and POST /companion/brain: the token headers as on the line
  function thinks(req: http.IncomingMessage, res: http.ServerResponse) {
    const answer = ([code, j]: Reply) => { log(`brain: ${req.method} ${code}`); res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(j)); };
    if (req.headers['cf-access-client-id'] !== clientId || req.headers['cf-access-client-secret'] !== clientSecret) { req.resume(); return answer([403, { error: 'refused' }]); }
    let text = '';
    req.on('data', (d: Buffer) => { if (text.length < 4096) text += d; });
    req.on('end', () => {
      if (req.method === 'GET') return answer(brain.get());
      let j = null;
      try { j = JSON.parse(text); } catch {}
      chose.push(j);
      answer(brain.post(j));
    });
  }
  // GET /companion/thing/<id>/<file>: the token headers as on the line; only what stands in her list at this moment, and never kept
  function thing(req: http.IncomingMessage, res: http.ServerResponse) {
    const [, id, file] = /^\/companion\/thing\/([\w-]{1,40})\/(look\.jpg|page\.html)$/.exec(req.url ?? '') ?? [], key = req.headers['cf-access-client-id'] === clientId && req.headers['cf-access-client-secret'] === clientSecret;
    const there = key && heldOn && held.things().some((x) => x.id === id && x.kind === 'made');
    log(`thing: ${id ?? 'none'} ${file ?? ''}: ${there ? 200 : key ? 404 : 403}`);
    if (!there) return res.writeHead(key ? 404 : 403, { 'content-type': 'application/json' }).end('{"error":"not found"}');
    res.writeHead(200, { 'content-type': file === 'look.jpg' ? 'image/jpeg' : 'text/html; charset=utf-8', 'cache-control': 'no-store' }).end(file === 'look.jpg' ? Buffer.from(LOOK, 'base64') : PAGE);
  }
  // GET /companion/app/...: the token headers as on the line
  function program(req: http.IncomingMessage, res: http.ServerResponse) {
    const name = (req.url ?? '').slice('/companion/app/'.length), key = req.headers['cf-access-client-id'] === clientId && req.headers['cf-access-client-secret'] === clientSecret;
    const file = key && lays && /^(?:now|[0-9a-f]{64})$/.test(name) ? `${app}/${lays}/${name === 'now' ? 'now.json' : name}` : '', there = !!file && fs.existsSync(file);
    if (there && name !== 'now') c.programs++;
    if (key && name === 'now') c.looks++;
    log(`program: ${name.slice(0, 12)} of ${lays || 'none'}: ${there ? 200 : key ? 404 : 403}`);
    if (!there) return res.writeHead(key ? 404 : 403, { 'content-type': 'application/json' }).end('{"error":"not found"}');
    res.writeHead(200, { 'content-type': name === 'now' ? 'application/json' : 'application/octet-stream', 'cache-control': 'no-store' }).end(fs.readFileSync(file));
  }
  const server = http.createServer((req, res) => {
    if (req.method === 'GET' && req.url?.startsWith('/companion/app/')) return void program(req, res);
    if (req.method === 'GET' && req.url?.startsWith('/companion/thing/')) return void thing(req, res);
    if (req.method === 'POST' && req.url === '/companion/toss') return toss(req, res);
    if (needs && (req.method === 'POST' || req.method === 'DELETE') && req.url === '/companion/push') return pushToken(req, res);
    if (req.method === 'POST' && req.url === '/companion/way-back') return wayBack(req, res);
    if ((req.method === 'GET' || req.method === 'POST') && req.url === '/companion/brain') return thinks(req, res);
    const url = new URL(req.url ?? '/', 'http://stub'), route = req.method === 'GET' ? routes[url.pathname] : undefined;
    const reply = ([code, j]: Reply) => {
      if (url.pathname !== '/counts') log(`${url.pathname}${url.search}: ${code} ${JSON.stringify(j)}`);
      res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(j));
    };
    if (!route) return reply([404, { error: 'not found' }]);
    Promise.resolve(route(url.searchParams)).then(reply);
  });
  server.on('upgrade', (req: http.IncomingMessage, socket: Duplex) => {
    const proto = String(req.headers['sec-websocket-protocol']).split(/\s*,\s*/).includes(PROTOCOL);
    const id = req.headers['cf-access-client-id'] === clientId, secret = req.headers['cf-access-client-secret'] === clientSecret;
    log(`line: ${req.url}, subprotocol ${proto ? 'ok' : 'missing'}, client id ${id ? 'matches' : 'does not match'}, client secret ${secret ? 'matches' : 'does not match'}`);
    if (refuse) { c.refused++; log('line: refused (switch refuse)'); return void socket.destroy(); }
    if (req.url !== '/companion/voice' || !proto) { c.refused++; return void socket.destroy(); }
    if (!id || !secret) { c.refused++; log('tunnel: refused (access)'); return void socket.destroy(); }
    const accept = crypto.createHash('sha1').update(`${req.headers['sec-websocket-key']}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64');
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\nSec-WebSocket-Protocol: ${PROTOCOL}\r\n\r\n`);
    c.lines++;
    line(socket);
  });

  // one line: a WebSocket of its own (RFC 6455, the part this line uses: text, binary, ping, pong and close; the phone masks its frames)
  function line(socket: Duplex) {
    const frame = (op: number, data: Buffer) => {
      const n = data.length;
      if (socket.writable) socket.write(Buffer.concat([Buffer.from(n < 126 ? [0x80 | op, n] : [0x80 | op, 126, n >> 8, n & 255]), data]));
    };
    const send = (j: FromHer) => frame(1, Buffer.from(JSON.stringify(j)));
    const ping = setInterval(() => frame(9, Buffer.alloc(0)), 25_000);
    let turn: Turn | null = null, last: Turn | null = null, cued = false, left = false, buf = Buffer.alloc(0);   // last: the turn that ended; a late played or frame still counts for it. left: the phone itself closes this line
    open.set(socket, () => { frame(8, Buffer.from([1000 >> 8, 1000 & 255])); socket.end(); });
    socket.on('error', () => {});
    socket.on('end', () => { socket.end(); });              // the app was killed: Node keeps its half of such a socket open, and the turn of a dead app held her for good (her real server closes it)
    socket.on('close', () => { clearInterval(ping); open.delete(socket); tell.delete(socket); turn?.stop(true, left); });
    const say = (j: NeedFromHer) => frame(1, Buffer.from(JSON.stringify(j)));
    tell.set(socket, say);
    if (names || brainOn || heldOn || ahead) say(hello());
    if (heldOn) say(holds());
    if (ahead) say({ type: 'reminders', all: ahead });
    if (needs) {                                           // after her list, each wipe word that the phone has not dropped yet
      for (const w of need.wipes) if (!w.dropped) say({ type: 'wipe', id: w.id, lines: w.lines });
    }
    socket.on('data', (d: Buffer) => {
      buf = Buffer.concat([buf, d]);
      while (buf.length >= 2) {
        const len = buf[1] & 127, at = len === 126 ? 4 : len === 127 ? 10 : 2;
        if (buf.length < at) return;
        const n = len === 126 ? buf.readUInt16BE(2) : len === 127 ? Number(buf.readBigUInt64BE(2)) : len;
        if (n > MAX_FRAME) { frame(8, Buffer.from([1009 >> 8, 1009 & 255])); return void socket.end(); }
        if (buf.length < at + 4 + n) return;
        const op = buf[0] & 15, data = Buffer.from(buf.subarray(at + 4, at + 4 + n));
        for (let i = 0; i < n; i++) data[i] ^= buf[at + (i & 3)];
        buf = buf.subarray(at + 4 + n);
        if (op === 1) message(data.toString());
        else if (op === 2) (turn ?? last)?.frame(n);
        else if (op === 9) frame(10, data);
        else if (op === 8) { left = true; tell.delete(socket); open.delete(socket); frame(8, Buffer.alloc(0)); socket.end(); }
      }
    });

    function message(data: string) {
      let j: ToHer | NeedToHer | null = null;
      try { j = JSON.parse(data); } catch { return; }
      if (j?.type === 'act') { if (!heldOn) return; held.act(j); for (const tells of tell.values()) tells(holds()); return; }
      if (j && (['yes', 'no'].includes(j.type) || (needs && ['history', 'dropped'].includes(j.type)))) return answerNeed(j as NeedToHer);
      if (j?.type === 'reminders') { rings.push(j); return log(`voice: rings ${j.rings.join(' ') || 'none'}${j.loud ? `, as an alarm ${j.loud.join(' ')}` : ''}, has shown ${j.shown?.join(' ') || 'none'}`); }
      if (j?.type === 'heard') turn?.text(j);
      else if (j?.type === 'end') (turn ?? last)?.end();
      else if (j?.type === 'stop') (turn ?? last)?.stop(!Number.isInteger(j.played));
      else if (j?.type === 'played') (turn ?? last)?.played(j.id);
      else if (j?.type === 'start') {
        if (deaf > 0) { deaf--; c.unanswered++; return log('voice: start not answered (switch deaf)'); }
        if (holder || busyOn) { c.busy++; log('voice: start refused (busy)'); return send({ type: 'error', code: 'busy' }); }
        last = null;
        turn = makeTurn(j, !cued && j.mode !== 'tv');
        cued = true;
      }
    }

    // with `needs`: his yes or no to an ask (a yes holds once, for the exact action and target, before its time is over; a yes
    // that does not hold also voids the ask), her thread's history (oldest first, never a wiped line), the phone's dropped
    function answerNeed(j: NeedToHer) {
      if (j.type === 'yes' || j.type === 'no') {
        const a = asks.get(j.id);
        if (j.type === 'no') { if (a) a.over = true; need.noes++; return; }
        const why: Why | undefined = !a ? 'unknown' : a.over ? 'used' : Date.now() > a.until ? 'late' : a.action !== j.action || a.target !== j.target ? 'changed' : undefined;
        if (a) a.over = true;
        const r = { id: j.id, held: !why, ...(why ? { why } : {}) };
        need.yes.push(r);
        say({ type: 'record', ...r });
      } else if (j.type === 'history') {
        if (j.before !== undefined && !/^l\d+$/.test(String(j.before))) return send({ type: 'error', code: 'bad_history' as ErrorCode });   // as her server refuses an id that is none
        const limit = Math.min(50, Math.max(1, Math.trunc(Number(j.limit)) || 20));
        const num = (id: string) => Number(String(id).slice(1)), before = j.before === undefined ? Infinity : num(j.before);
        const all = threadLines.filter((l) => !wiped.has(l.id) && num(l.id) < before);
        say({ type: 'history', lines: all.slice(-limit), more: all.length > limit });
      } else if (j.type === 'dropped') {
        const w = need.wipes.find((x) => x.id === j.id);
        if (w) w.dropped = true;
      }
    }

    function makeTurn(s: Start, cue: boolean): Turn {
      const count: TurnCount = { made: 0, pieces: 0, played: 0, stopped: false, badPlayed: 0, cue, ended: null, ear: null,
        start: { rate: s.rate ?? null, out: s.out ?? null, timeZone: s.timeZone ?? null }, frames: 0, wrongSize: 0, late: 0, afterMark: { frames: 0, played: 0 } };
      const played = new Set<number>(), playedAfterMark = new Set<number>();
      const sound = { ear: EAR, words: 'unknown', voice: 'unknown', out: s.out };   // what her own ear knows beside the words
      let listening = true, stopped = false, over = false, mute = false, his = false, sent = 0;   // his: the phone's own end, stop or first played came
      let saidHis = '';
      let hisLineId: string | undefined, herLineId: string | undefined;
      const saidHer: string[] = [];
      const finish = (code?: string) => {
        if (over) return;
        over = true; listening = false; turn = null; last = self; count.ended = code ?? 'done';
        if (holder === self) { holder = null; waits = []; }
        if (needs && !code && saidHis) {
          const at = Date.now();
          const hisId = hisLineId ?? `l${++nextLine}`;
          hisLineId = hisId;
          threadLines.push({ id: hisId, who: 'his', text: saidHis, at });
          if (saidHer.length) {
            const herId = herLineId ?? `l${++nextLine}`;
            herLineId = herId;
            threadLines.push({ id: herId, who: 'her', text: saidHer.join(' '), at: at + 1, model: 'made-up-model' });
          }
        }
        const counts = { made: count.made, sent, played: count.played };   // sent: each sentence's sound goes out whole, at once
        const lineIds = needs && !code ? { ...(hisLineId ? { hisLineId } : {}), ...(herLineId ? { herLineId } : {}) } : {};
        if (!mute) {
          send(code ? { type: 'error', code: code as ErrorCode, ...counts } : { type: 'done', ...counts, ...lineIds });
          send({ type: 'state', state: 'idle' });
        }
        log(`voice: turn ${code ?? 'done'}${stopped ? ' (stopped)' : ''}, ${count.made} sentences, ${count.pieces} sound pieces`);
      };
      const say = ([text, pieces]: Said) => {
        if (stopped || over) return;
        const id = ++count.made;
        saidHer.push(text);
        if (needs && !herLineId) herLineId = `l${++nextLine}`;
        send({ type: 'sentence', id, text, filler: false, ...(herLineId ? { lineId: herLineId } : {}) });
        for (let seq = 1; seq <= pieces; seq++) {
          if (!count.pieces++) send({ type: 'state', state: 'speaking' });
          send({ type: 'audio', id, seq, sampleRate: RATE });
          frame(2, PIECE);
        }
        if (pieces) sent++;
      };
      const heard = (said: string, ear: string, from: object) => {   // his turn has ended: her heard and thinking; her brain is asked
        listening = false; count.ear = ear; saidHis = said;
        if (needs) hisLineId = `l${++nextLine}`;
        send({ type: 'heard', text: said, ...(hisLineId ? { lineId: hisLineId } : {}) });
        send({ type: 'state', state: 'thinking' });
        asked.push({ text: said, heard: from, timeZone: s.timeZone });
      };
      const answer = (said: string, ear: string, from: object, slow: boolean) => {
        heard(said, ear, from);
        const list = slow ? SLOW : ANSWER, gap = slow ? SLOW_GAP_MS : GAP_MS;
        if (step) waits = [...(slow ? SLOW.map((a, i) => ({ name: `sentence ${i + 1}`, run: () => say(a) })) : [{ name: 'sentences', run: () => ANSWER.forEach((a) => say(a)) }]),
          { name: 'done', run: () => finish() }];
        else { list.forEach((a, i) => setTimeout(say, i * gap, a)); setTimeout(finish, (list.length - 1) * gap); }
      };
      const self: Turn = {
        get listening() { return listening; },
        text(l) {                                            // a partial text starts nothing (her switch early is off); the final is his turn
          if (!listening || l.final !== true) return;
          const said = String(l.text).replace(/\s+/g, ' ').trim().slice(0, 500);
          if (!said) { count.ear = l.ear; return finish('empty'); }
          answer(said, l.ear, { ear: l.ear, words: l.words, voice: l.voice, out: s.out }, said.toLowerCase() === 'slow');
        },
        end() {                                              // his sound is done: her ear has H1 if a frame came, else no words
          his = true;
          if (!listening) return;
          if (!count.frames) { count.ear = 'sound'; return finish('empty'); }
          answer(H1, 'sound', sound, false);
        },
        stop(dropped = false, left = false) {                              // idle at once; the turn ends at its done (in step mode at once: the steps that wait are dropped)
          his = true;
          if (over) return;
          stopped = count.stopped = true; mute = dropped;
          if (left && listening && !count.frames) turns.splice(turns.indexOf(count), 1);   // the phone gave this line up before a sound of his was in it, and asks for the turn anew on its next one: no turn of his. A machine of the cloud stood still for 5 s there
          send({ type: 'state', state: 'idle' });
          if (listening) { listening = false; return finish(); }
          if (holder === self && waits.length) { if (holdDone) waits = waits.slice(-1); else { waits = []; finish(); } }
        },
        played(id) {
          his = true;
          if (!(Number.isInteger(id) && id >= 1 && id <= count.made)) return void count.badPlayed++;
          count.played = played.add(id).size;
          if (marked) count.afterMark.played = playedAfterMark.add(id).size;
        },
        frame(bytes) {
          count.frames++;
          if (bytes !== FRAME_BYTES) count.wrongSize++;
          if (his) count.late++;
          if (marked) count.afterMark.frames++;
        },
        hear(slow) { answer(H1, 'sound', sound, slow); },   // her ear ends his turn by its own rule
        quiet() { count.ear = 'sound'; finish('empty'); },   // her ear gives the turn up with no words
        fail(code) {                                         // ears: at once; voice: her sentence S1 with no sound; any other code after his heard line
          if (code === 'ears') { count.ear = 'sound'; return finish(code); }
          heard(H1, 'sound', sound);
          if (code === 'voice') say([S1, 0]);
          finish(code);
        },
      };
      holder = self;
      turns.push(count);
      send({ type: 'state', state: 'listening' });
      if (cue) { send({ type: 'audio', id: 0, seq: 1, sampleRate: RATE }); frame(2, CUE); }
      return self;
    }
  }

  return {
    server, turns, asked,
    close: () => { for (const timer of jobTimers) clearTimeout(timer); jobTimers.clear(); for (const s of open.keys()) s.destroy(); for (const stop of waiting) stop(); return new Promise<void>((ok) => server.close(() => ok())); },
  };
}

if (import.meta.main) {
  const [port, clientId, clientSecret, ...modes] = process.argv.slice(2);
  if (!port || !clientId || !clientSecret || modes.some((m) => m !== 'step' && m !== 'needs')) { console.log('usage: node src/talk/door-stub.ts <port> <client id> <client secret> [step] [needs]   (made-up values only)'); process.exit(2); }
  const step = modes.includes('step'), needs = modes.includes('needs');
  const stub = makeStub({ clientId, clientSecret, step, needs, ...(process.env.STUB_APP ? { app: process.env.STUB_APP } : {}), log: (l) => console.log(l) });
  stub.server.listen(Number(port), '127.0.0.1', () => console.log(`door stub: listening on http://127.0.0.1:${port}${step ? ', step mode' : ''} (the talk line /companion/voice, the counts GET /counts, the next step GET /go, the flows' script GET /reset /hear /quiet /fail /deaf /drop /refuse /busy /brain /holds /app /hold-done /mark /wait${needs ? '; with needs: GET /abilities /ask /wipe, POST /companion/toss' : ''})`));
}
