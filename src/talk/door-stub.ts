// A stub of her door for the cloud: a small server on 127.0.0.1 that speaks her talk line (lines.ts: her contract "Voice socket"
// and "The door contract") with made-up sentences and made-up sound pieces, and counts `played` as her line does (a set of
// sentence ids). door.check.ts --stub runs
// the same door scenarios against it as against her real server code, so it cannot drift from the contract without a red test.
// - The line: /companion/voice with the subprotocol ae-voice and the two service-token headers equal to the made-up pair given at
//   start; anything else has its socket closed (as her gate does). A ping every 25 s; a frame over 64 KiB closes the line (1009).
//   Each try to open it is one log line: its path, the subprotocol, and whether each header matched (never a header's value).
// - Heard text only (the app's own ear): a partial text starts nothing; the final text is his turn; no words: error empty.
// - One turn at a time over all lines (busy). stop: idle at once, no sentence or sound of that turn after it; the turn ends at done.
// - Her answer: "slow" (any case) gives three sentences 1 s apart, anything else S1 and S2 in two takes. Her sound: pieces of 1 s,
//   all of a sentence sent at once after its sentence line: 2 pieces for S1 of her normal answer, 20 (20 s) for the first sentence
//   of her slow answer, 1 for each other sentence.
// - Step mode (for the cloud flow, which looks at the screen in steps): a turn does nothing by time. After his final text (her
//   heard and thinking) it waits, and each GET /go runs its next step: her normal answer (1) her three sentences with their
//   sound, (2) done and idle; her slow answer (1) to (3) one sentence each, (4) done and idle. GET /go answers 200 with the step it
//   ran ({"turn":1,"step":"sentences"}) once all of it is sent, 409 when no turn waits. A stop (or a closed line) drops the steps
//   that wait and ends the turn at once with its done.
// - GET /counts: {"turns":[{"made":3,"pieces":4,"played":3,"stopped":false}]}, for each turn her sentence lines, the pieces of
//   sound it sent, the sentences reported played (her meaning: the ids of its played lines, each counted once), and whether his
//   stop (or a closed line) ended it. Her done and error carry made, sent (the sentences whose sound went out whole) and played.
//   node src/talk/door-stub.ts <port> <client id> <client secret> [step]     (made-up values only)
/// <reference types="node" />
import crypto from 'node:crypto';
import http from 'node:http';
import type { Duplex } from 'node:stream';
import { MAX_FRAME, PROTOCOL } from './lines.ts';
import type { FromHer, ToHer } from './lines.ts';

// the made-up sentences (her own tests' S1 and S2; S2 is 20 words: two takes, as her bridge cuts it)
export const S1 = 'Two screens are left.', S2 = 'Then the last one waits for you, and after that the whole app is ready for the big screen tonight.';
// each sentence with its pieces of sound
type Said = [text: string, pieces: number];
const ANSWER: Said[] = [[S1, 2], [S2.split(' ').slice(0, 10).join(' '), 1], [S2.split(' ').slice(10).join(' '), 1]];
const SLOW: Said[] = [[S1, 20], ['A second one.', 1], ['A third one.', 1]], GAP_MS = 1000;
const RATE = 24_000, PIECE = Buffer.alloc(2 * RATE);   // her sound: 1 s of a soft made-up tone, 16-bit mono
for (let i = 0; i < RATE; i++) PIECE.writeInt16LE(Math.round(2000 * Math.sin(i / 8)), 2 * i);

export type TurnCount = { made: number; pieces: number; played: number; stopped: boolean };
type Start = Extract<ToHer, { type: 'start' }>;
type Heard = Extract<ToHer, { type: 'heard' }>;
type Step = { name: string; run: () => void };

export function makeStub({ clientId, clientSecret, step = false, log = () => {} }: { clientId: string; clientSecret: string; step?: boolean; log?: (l: string) => void }) {
  const turns: TurnCount[] = [], asked: { text: string; heard: object; timeZone: string }[] = [], sockets = new Set<Duplex>();
  let busy = false, waits: Step[] = [];   // waits: in step mode, the steps of the turn that waits for GET /go
  const server = http.createServer((req, res) => {
    const answer = (code: number, j: object) => res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(j));
    if (req.method === 'GET' && req.url === '/counts') return answer(200, { turns });
    if (req.method !== 'GET' || req.url !== '/go') return answer(404, { error: 'not found' });
    const next = waits.shift();
    log(`go: ${next ? next.name : 'no turn waits'}`);
    if (!next) return answer(409, { error: 'no turn waits' });
    next.run();
    answer(200, { turn: turns.length, step: next.name });
  });
  server.on('upgrade', (req: http.IncomingMessage, socket: Duplex) => {
    const proto = String(req.headers['sec-websocket-protocol']).split(/\s*,\s*/).includes(PROTOCOL);
    const id = req.headers['cf-access-client-id'] === clientId, secret = req.headers['cf-access-client-secret'] === clientSecret;
    log(`line: ${req.url}, subprotocol ${proto ? 'ok' : 'missing'}, client id ${id ? 'matches' : 'does not match'}, client secret ${secret ? 'matches' : 'does not match'}`);
    if (req.url !== '/companion/voice' || !proto) return void socket.destroy();
    if (!id || !secret) { log('tunnel: refused (access)'); return void socket.destroy(); }
    const accept = crypto.createHash('sha1').update(`${req.headers['sec-websocket-key']}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64');
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\nSec-WebSocket-Protocol: ${PROTOCOL}\r\n\r\n`);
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
    let turn: Turn | null = null, last: Turn | null = null, buf = Buffer.alloc(0);   // last: the turn that ended; a late played still counts for it
    sockets.add(socket);
    socket.on('error', () => {});
    socket.on('close', () => { clearInterval(ping); sockets.delete(socket); turn?.stop(); });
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
        else if (op === 9) frame(10, data);
        else if (op === 8) { frame(8, Buffer.alloc(0)); socket.end(); }
      }
    });

    function message(data: string) {
      let j: ToHer | null = null;
      try { j = JSON.parse(data); } catch { return; }
      if (j?.type === 'heard') turn?.text(j);
      else if (j?.type === 'stop') turn?.stop();
      else if (j?.type === 'played') (turn ?? last)?.played(j.id);
      else if (j?.type === 'start') {
        if (busy) { log('voice: start refused (busy)'); return send({ type: 'error', code: 'busy' }); }
        last = null;
        turn = makeTurn(j);
      }
    }

    type Turn = ReturnType<typeof makeTurn>;
    function makeTurn(s: Start) {
      const count: TurnCount = { made: 0, pieces: 0, played: 0, stopped: false }, played = new Set<number>();
      let listening = true, stopped = false;
      busy = true;
      turns.push(count);
      send({ type: 'state', state: 'listening' });
      const finish = (code?: 'empty') => {
        busy = false; turn = null; last = self;
        const counts = { made: count.made, sent: count.made, played: count.played };   // sent: each sentence's sound goes out whole, at once
        send(code ? { type: 'error', code, ...counts } : { type: 'done', ...counts });
        send({ type: 'state', state: 'idle' });
        log(`voice: turn ${code ?? 'done'}${stopped ? ' (stopped)' : ''}, ${count.made} sentences, ${count.pieces} sound pieces`);
      };
      const say = ([text, pieces]: Said) => {
        if (stopped) return;
        const id = ++count.made;
        send({ type: 'sentence', id, text, filler: false });
        for (let seq = 1; seq <= pieces; seq++) {
          if (!count.pieces++) send({ type: 'state', state: 'speaking' });
          send({ type: 'audio', id, seq, sampleRate: RATE });
          frame(2, PIECE);
        }
      };
      const self = {
        text(l: Heard) {                                     // a partial text starts nothing (her switch early is off); the final is his turn
          if (!listening || l.final !== true) return;
          listening = false;
          const said = String(l.text).replace(/\s+/g, ' ').trim().slice(0, 500);
          if (!said) return finish('empty');
          send({ type: 'heard', text: said });
          send({ type: 'state', state: 'thinking' });
          asked.push({ text: said, heard: { ear: l.ear, words: l.words, voice: l.voice, out: s.out }, timeZone: s.timeZone });
          const slow = said.toLowerCase() === 'slow', answer = slow ? SLOW : ANSWER, gap = slow ? GAP_MS : 0;
          if (step) waits = [...(slow ? SLOW.map((a, i) => ({ name: `sentence ${i + 1}`, run: () => say(a) })) : [{ name: 'sentences', run: () => ANSWER.forEach((a) => say(a)) }]),
            { name: 'done', run: () => finish() }];
          else { answer.forEach((a, i) => setTimeout(say, i * gap, a)); setTimeout(finish, (answer.length - 1) * gap); }
        },
        stop() {                                             // idle at once; the turn ends at its done (in step mode at once: the steps that wait are dropped)
          stopped = count.stopped = true;
          send({ type: 'state', state: 'idle' });
          if (listening || waits.length) { listening = false; waits = []; finish(); }
        },
        played(id: number) { if (Number.isInteger(id) && id >= 1 && id <= count.made) count.played = played.add(id).size; },
      };
      return self;
    }
  }

  return {
    server, turns, asked,
    close: () => { for (const s of sockets) s.destroy(); return new Promise<void>((ok) => server.close(() => ok())); },
  };
}

if (import.meta.main) {
  const [port, clientId, clientSecret, mode] = process.argv.slice(2);
  if (!port || !clientId || !clientSecret || (mode !== undefined && mode !== 'step')) { console.log('usage: node src/talk/door-stub.ts <port> <client id> <client secret> [step]   (made-up values only)'); process.exit(2); }
  const stub = makeStub({ clientId, clientSecret, step: mode === 'step', log: (l) => console.log(l) });
  stub.server.listen(Number(port), '127.0.0.1', () => console.log(`door stub: listening on http://127.0.0.1:${port}${mode ? ', step mode' : ''} (the talk line /companion/voice, the counts GET /counts, the next step GET /go)`));
}
