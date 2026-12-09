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
export const TOSS_TIMEOUT_MS = 30_000;

export type TossFetch = (
  url: string,
  init: { method: 'POST'; headers: Record<string, string>; body: string; signal?: AbortSignal },
) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

export type JobState = 'sending' | 'retry-wait' | 'accepted' | 'done' | 'failed' | 'error';

export type JobRecord = {
  key: string;
  id: string | null;
  kind: TossKind;
  from: string;
  words: string;
  status: JobState;
  retryable: boolean;
  attempts: number;
  detail: string;
  summary: string;
  lineId?: string;
  createdAt: number;
  updatedAt: number;
};

export type TossInput = { kind: TossKind; from: string; words: string; body: string; key?: string };

export const tossUrl = (address: string): string => `${address.replace(/\/$/, '')}/companion/toss`;

// Choose which job drives the banner: always prefer a retryable job over an earlier terminal unretryable error,
// so a >8 MiB / 413 / bad-address failure can never block retrying a later failed job.
export function pickJobBanner(jobs: readonly JobRecord[]): { retryable: JobRecord | null; note: string; isError: boolean } {
  const retryable =
    jobs.find((j) => j.retryable && j.status === 'error') ??
    jobs.find((j) => j.retryable) ??
    null;
  if (retryable) {
    return { retryable, note: retryable.detail, isError: retryable.status === 'error' };
  }
  const latest = jobs.at(-1);
  if (latest && latest.status === 'error') {
    return { retryable: null, note: latest.detail, isError: true };
  }
  return { retryable: null, note: '', isError: false };
}

type InternalJob = Omit<JobRecord, 'retryable'> & { payload: Toss | null; cancelRetry?: () => void };
type EarlyResult = { status: JobStatus; summary: string; lineId?: string; at: number };

export function makeTossQueue(o: {
  door: Door;
  fetch?: TossFetch;
  clock?: Clock;
  now?: () => number;
  timeoutMs?: number;
  onChange: (jobs: JobRecord[]) => void;
}) {
  const sendHttp: TossFetch = o.fetch ?? ((url, init) => fetch(url, init));
  const clock = o.clock ?? realClock;
  const now = o.now ?? Date.now;
  const timeoutMs = o.timeoutMs ?? TOSS_TIMEOUT_MS;
  let door: Door = o.door;
  const jobs: InternalJob[] = [];
  const earlyResults = new Map<string, EarlyResult>();
  const inflight = new Set<AbortController>();
  let seq = 0;
  let shut = false;

  const isFinished = (job: InternalJob) => job.status === 'done' || job.status === 'failed';
  const isRetryable = (job: InternalJob) =>
    job.payload !== null && (job.status === 'retry-wait' || job.status === 'error');
  const snapshot = (): JobRecord[] =>
    jobs.map(({ payload: _p, cancelRetry: _c, ...rest }) => ({ ...rest, retryable: isRetryable(jobs.find((x) => x.key === rest.key)!) }));
  const emit = () => { if (!shut) o.onChange(snapshot()); };

  const headers = () => ({
    'CF-Access-Client-Id': door.clientId,
    'CF-Access-Client-Secret': door.clientSecret,
    'content-type': 'application/json',
  });

  async function attempt(job: InternalJob): Promise<void> {
    if (shut || !job.payload || isFinished(job)) return;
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
      if (shut || !job.payload || isFinished(job)) return;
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

    const controller = new AbortController();
    inflight.add(controller);
    let timedOut = false;
    let cancelTimeout: (() => void) | undefined;
    try {
      const request = sendHttp(tossUrl(door.address), {
        method: 'POST',
        headers: headers(),
        body: serialized,
        signal: controller.signal,
      });
      const r = await new Promise<Awaited<ReturnType<TossFetch>>>((resolve, reject) => {
        cancelTimeout = clock(timeoutMs, () => {
          timedOut = true;
          controller.abort();
          reject(new Error('request timed out'));
        });
        request.then(resolve, reject);
      });
      cancelTimeout?.();
      cancelTimeout = undefined;
      if (shut || isFinished(job)) return;
      if (r.ok) {
        const j = (await r.json()) as { ok?: unknown; id?: unknown };
        if (shut || isFinished(job)) return;
        if (j && j.ok === true && typeof j.id === 'string' && j.id) {
          job.id = j.id;
          job.payload = null;   // guard (b): release bytes as soon as server accepts the toss
          const early = earlyResults.get(j.id);
          if (early) {
            earlyResults.delete(j.id);
            job.status = early.status;
            job.summary = early.summary;
            job.lineId = early.lineId;
            job.detail = early.status === 'done' ? 'Finished' : 'Job failed';
            job.updatedAt = early.at;
          } else {
            job.status = 'accepted';
            job.detail = 'Accepted by her server. Waiting for result...';
            job.updatedAt = now();
          }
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
        if (r.status === 400) job.payload = null;
        job.updatedAt = now();
        emit();
        return;
      }
      scheduleRetry(`Her server answered ${r.status}.`);
    } catch (e) {
      if (shut || isFinished(job)) return;
      scheduleRetry(
        timedOut
          ? 'Timed out waiting for her server.'
          : `Could not reach her server (${e instanceof Error ? e.message : String(e)}).`,
      );
    } finally {
      cancelTimeout?.();
      inflight.delete(controller);
    }
  }

  return {
    submit(input: TossInput): JobRecord | null {
      if (shut) return null;
      if (!addressOk(door.address)) {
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

    updateDoor(nextDoor: Door) {
      if (shut) return;
      door = nextDoor;
      if (!addressOk(door.address)) return;
      for (const job of jobs) {
        if (job.payload && (job.status === 'error' || job.status === 'retry-wait')) {
          job.cancelRetry?.();
          job.cancelRetry = undefined;
          job.attempts = 0;
          void attempt(job);
        }
      }
    },

    retry(key: string): boolean {
      const job = jobs.find((x) => x.key === key);
      if (!job || !job.payload || job.status === 'sending' || job.status === 'accepted' || job.status === 'done' || job.status === 'failed') return false;
      void attempt(job);
      return true;
    },

    applyJobResult(e: Extract<NeedFromHer, { type: 'job' }>) {
      const existing = jobs.find((x) => (e.key && x.key === e.key) || x.id === e.id);
      const ts = e.at ?? now();
      if (existing) {
        existing.cancelRetry?.();
        existing.cancelRetry = undefined;
        existing.id = e.id;
        existing.payload = null;
        existing.status = e.status;
        existing.summary = e.summary;
        existing.lineId = e.lineId;
        existing.detail = e.status === 'done' ? 'Finished' : 'Job failed';
        existing.updatedAt = ts;
        earlyResults.delete(e.id);
        emit();
      } else {
        earlyResults.set(e.id, { status: e.status as JobStatus, summary: e.summary, lineId: e.lineId, at: ts });
      }
    },

    applyWipe(lines: readonly string[] | 'all') {
      if (lines === 'all') {
        for (const j of jobs) { j.cancelRetry?.(); j.payload = null; }
        jobs.length = 0;
        earlyResults.clear();
        emit();
        return;
      }
      const drop = new Set(lines);
      for (const [id, res] of earlyResults) {
        if (res.lineId && drop.has(res.lineId)) earlyResults.delete(id);
      }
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
      earlyResults.clear();
      for (const c of inflight) c.abort();
      inflight.clear();
      for (const job of jobs) {
        job.cancelRetry?.();
        job.cancelRetry = undefined;
        job.payload = null;
      }
    },
  };
}

export type TossQueue = ReturnType<typeof makeTossQueue>;
