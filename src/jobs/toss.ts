// Idempotent toss queue with exponential backoff retry (row 11) and job result reconciliation (row 15).
// - Sends ONLY to <door.address>/companion/toss with her two CF-Access headers.
// - Reuses the exact same idempotency `key` across automatic and manual retries so a lost HTTP reply never
//   creates a duplicate job on her server.
// - Clears the payload body from memory immediately once accepted (guard (b)) and drops wiped job results.
import { addressOk } from '../shell/shell.ts';
import type { Door } from '../shell/shell.ts';
import type { JobStatus, NeedFromHer, Toss, TossKind } from '../talk/needs.ts';
import { FIRST_WAIT_MS, MAX_WAIT_MS, realClock } from '../talk/talk-line.ts';
import type { Clock } from '../talk/talk-line.ts';

export const TOSS_MAX_BYTES = 8 * 1024 * 1024;
export const MAX_AUTO_RETRIES = 5;

export type TossFetch = (
  url: string,
  init: { method: 'POST'; headers: Record<string, string>; body: string },
) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

export type JobState = 'sending' | 'retry-wait' | 'accepted' | 'done' | 'failed' | 'error';

export type JobRecord = {
  key: string;
  id: string | null;
  kind: TossKind;
  from: string;
  words: string;
  status: JobState;
  attempts: number;
  detail: string;
  summary: string;
  lineId?: string;
  createdAt: number;
  updatedAt: number;
};

export type TossInput = { kind: TossKind; from: string; words: string; body: string; key?: string };

export const tossUrl = (address: string): string => `${address.replace(/\/$/, '')}/companion/toss`;

type InternalJob = JobRecord & { payload: Toss | null; cancelRetry?: () => void };

export function makeTossQueue(o: {
  door: Door;
  fetch?: TossFetch;
  clock?: Clock;
  now?: () => number;
  onChange: (jobs: JobRecord[]) => void;
}) {
  const sendHttp: TossFetch = o.fetch ?? ((url, init) => fetch(url, init));
  const clock = o.clock ?? realClock;
  const now = o.now ?? Date.now;
  const jobs: InternalJob[] = [];
  let seq = 0;
  let shut = false;

  const snapshot = (): JobRecord[] => jobs.map(({ payload: _p, cancelRetry: _c, ...rest }) => ({ ...rest }));
  const emit = () => { if (!shut) o.onChange(snapshot()); };

  const headers = () => ({
    'CF-Access-Client-Id': o.door.clientId,
    'CF-Access-Client-Secret': o.door.clientSecret,
    'content-type': 'application/json',
  });

  async function attempt(job: InternalJob): Promise<void> {
    if (shut || !job.payload) return;
    job.cancelRetry?.();
    job.cancelRetry = undefined;
    job.status = 'sending';
    job.attempts += 1;
    job.detail = job.attempts > 1 ? `Retrying (attempt ${job.attempts})...` : 'Handing to her...';
    job.updatedAt = now();
    emit();

    const serialized = JSON.stringify(job.payload);
    if (new TextEncoder().encode(serialized).length > TOSS_MAX_BYTES) {
      job.status = 'error';
      job.detail = 'That file is over her 8 MiB size limit.';
      job.payload = null;
      job.updatedAt = now();
      emit();
      return;
    }

    const scheduleRetry = (why: string) => {
      if (shut || !job.payload) return;
      if (job.attempts >= MAX_AUTO_RETRIES) {
        job.status = 'error';
        job.detail = `${why} Tap Retry to send with the same key.`;
        job.updatedAt = now();
        emit();
        return;
      }
      const waitMs = Math.min(MAX_WAIT_MS, FIRST_WAIT_MS * 2 ** (job.attempts - 1));
      job.status = 'retry-wait';
      job.detail = `${why} Retrying...`;
      job.updatedAt = now();
      emit();
      job.cancelRetry = clock(waitMs, () => {
        job.cancelRetry = undefined;
        void attempt(job);
      });
    };

    try {
      const r = await sendHttp(tossUrl(o.door.address), {
        method: 'POST',
        headers: headers(),
        body: serialized,
      });
      if (shut) return;
      if (r.ok) {
        const j = (await r.json()) as { ok?: unknown; id?: unknown };
        if (j && j.ok === true && typeof j.id === 'string' && j.id) {
          job.id = j.id;
          job.status = 'accepted';
          job.detail = 'Accepted by her server. Waiting for result...';
          job.payload = null;   // guard (b): release bytes as soon as server accepts the toss
          job.updatedAt = now();
          emit();
          return;
        }
        scheduleRetry('Unexpected reply from her server.');
        return;
      }
      if (r.status === 403) {
        job.status = 'error';
        job.detail = 'Her door refused the job (check Settings token).';
        job.updatedAt = now();
        emit();
        return;
      }
      if (r.status === 413) {
        job.status = 'error';
        job.detail = 'That file is over her 8 MiB size limit.';
        job.payload = null;
        job.updatedAt = now();
        emit();
        return;
      }
      if (r.status === 400 || r.status === 404 || r.status === 501) {
        job.status = 'error';
        job.detail = r.status === 404 || r.status === 501
          ? 'Her server does not accept jobs yet.'
          : 'Her server could not read that job.';
        job.updatedAt = now();
        emit();
        return;
      }
      scheduleRetry(`Her server answered ${r.status}.`);
    } catch (e) {
      if (shut) return;
      scheduleRetry(`Could not reach her server (${e instanceof Error ? e.message : String(e)}).`);
    }
  }

  return {
    submit(input: TossInput): JobRecord | null {
      if (shut) return null;
      if (!addressOk(o.door.address)) {
        const bad: InternalJob = {
          key: input.key ?? `toss-${now()}-${++seq}`,
          id: null,
          kind: input.kind,
          from: input.from,
          words: input.words,
          status: 'error',
          attempts: 0,
          detail: 'Her address is not valid.',
          summary: '',
          createdAt: now(),
          updatedAt: now(),
          payload: null,
        };
        jobs.push(bad);
        emit();
        return snapshot().at(-1) ?? null;
      }
      if (!input.body) return null;
      const key = input.key ?? `toss-${now()}-${++seq}`;
      const ts = now();
      const job: InternalJob = {
        key,
        id: null,
        kind: input.kind,
        from: input.from,
        words: input.words,
        status: 'sending',
        attempts: 0,
        detail: 'Handing to her...',
        summary: '',
        createdAt: ts,
        updatedAt: ts,
        payload: { key, kind: input.kind, from: input.from, words: input.words, body: input.body },
      };
      jobs.push(job);
      void attempt(job);
      return snapshot().at(-1) ?? null;
    },

    retry(key: string): boolean {
      const job = jobs.find((x) => x.key === key);
      if (!job || !job.payload || job.status === 'sending' || job.status === 'accepted' || job.status === 'done') return false;
      void attempt(job);
      return true;
    },

    applyJobResult(e: Extract<NeedFromHer, { type: 'job' }>) {
      const existing = jobs.find((x) => x.id === e.id);
      const ts = e.at ?? now();
      if (existing) {
        existing.status = e.status;
        existing.summary = e.summary;
        existing.lineId = e.lineId;
        existing.detail = e.status === 'done' ? 'Finished' : 'Job failed';
        existing.updatedAt = ts;
      } else {
        jobs.push({
          key: `remote-${e.id}`,
          id: e.id,
          kind: 'text',
          from: 'server',
          words: '',
          status: e.status as JobStatus,
          attempts: 1,
          detail: e.status === 'done' ? 'Finished' : 'Job failed',
          summary: e.summary,
          lineId: e.lineId,
          createdAt: ts,
          updatedAt: ts,
          payload: null,
        });
      }
      emit();
    },

    applyWipe(lines: readonly string[] | 'all') {
      if (lines === 'all') {
        for (const j of jobs) { j.cancelRetry?.(); j.payload = null; }
        jobs.length = 0;
        emit();
        return;
      }
      const drop = new Set(lines);
      let changed = false;
      for (let i = jobs.length - 1; i >= 0; i--) {
        if (jobs[i].lineId && drop.has(jobs[i].lineId!)) {
          jobs[i].cancelRetry?.();
          jobs.splice(i, 1);
          changed = true;
        }
      }
      if (changed) emit();
    },

    list: snapshot,

    close() {
      shut = true;
      for (const job of jobs) {
        job.cancelRetry?.();
        job.cancelRetry = undefined;
        job.payload = null;
      }
    },
  };
}

export type TossQueue = ReturnType<typeof makeTossQueue>;
