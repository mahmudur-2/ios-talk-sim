// The unified thread state helpers (slice 1, goal 1): combines history (row 12), live typed & spoken turns,
// wipe handling (row 13, guard (b): memory only, never written to disk), always-shown way-back (row 9, guard (a)),
// and 12-hour US Eastern timestamps via src/time/eastern.ts. Pure TypeScript, no React Native dependency.
import { shown } from '../talk/needs.ts';
import type { HistoryLine } from '../talk/needs.ts';
import { eastern } from '../time/eastern.ts';
import { addressOk } from './shell.ts';
import type { Door } from './shell.ts';

export const HISTORY_PAGE = 20;

export type TurnOrigin = 'history' | 'typed' | 'spoken' | 'job';
export type ThreadJobStatus = 'sending' | 'retry-wait' | 'accepted' | 'done' | 'failed';
export type ThreadItem = {
  id: string;
  who: 'his' | 'her';
  text: string;
  at: number;
  origin: TurnOrigin;
  model?: string;
  pending?: boolean;
  jobId?: string;
  jobStatus?: ThreadJobStatus;
};

export type WayBackState = { status: 'idle' | 'sending' | 'ok' | 'error'; detail: string };
export type ThreadView = {
  items: ThreadItem[];
  more: boolean;
  loadingHistory: boolean;
  abilities: string[] | null;
  wayBack: WayBackState;
};

export const FIRST_WAY_BACK: WayBackState = { status: 'idle', detail: '' };
export const FIRST_THREAD: ThreadView = {
  items: [],
  more: false,
  loadingHistory: false,
  abilities: null,
  wayBack: FIRST_WAY_BACK,
};

// Every timestamp shown in the thread goes through src/time/eastern.ts (12-hour Eastern, month first, never 24-hour).
export function formatTime(at: number): string {
  return eastern(at).time;
}

export function formatStamp(at: number): string {
  const e = eastern(at);
  return `${e.date}, ${e.time}`;
}

export function formatDayHeading(at: number): string {
  const e = eastern(at);
  return `${e.weekday}, ${e.date}`;
}

// Guard (a): way-back is always shown, announced or not; every other ability requires her hello list.
export const canShow = (ability: string, thread: Pick<ThreadView, 'abilities'>): boolean => shown(ability, thread.abilities);

export function oldestHistoryId(items: readonly ThreadItem[]): string | undefined {
  return items.find((item) => item.origin === 'history')?.id;
}

// Merge server history lines (oldest first) into the in-memory thread without duplicates or wiped lines.
export function mergeHistory(
  current: readonly ThreadItem[],
  incoming: readonly HistoryLine[],
  wipedIds: ReadonlySet<string> = new Set(),
): ThreadItem[] {
  const fresh: ThreadItem[] = incoming
    .filter((line) => !wipedIds.has(line.id))
    .map((line) => ({
      id: line.id,
      who: line.who,
      text: line.text,
      at: line.at,
      origin: 'history' as const,
      ...(line.model ? { model: line.model } : {}),
    }));

  const seen = new Set<string>();
  const historyMap = new Map<string, ThreadItem>();
  const live: ThreadItem[] = [];

  for (const item of fresh) {
    historyMap.set(item.id, item);
  }
  for (const item of current) {
    if (wipedIds.has(item.id)) continue;
    if (item.origin === 'history') {
      if (!historyMap.has(item.id)) historyMap.set(item.id, item);
    } else {
      live.push(item);
    }
  }

  const orderedHistory = [...historyMap.values()].sort((a, b) => {
    if (a.at !== b.at) return a.at - b.at;
    return a.id.localeCompare(b.id, undefined, { numeric: true });
  });

  const out: ThreadItem[] = [];
  for (const item of [...orderedHistory, ...live]) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
  }
  return out;
}

// Guard (b): drop wiped lines immediately from the in-memory thread.
export function applyWipe(items: readonly ThreadItem[], lines: readonly string[] | 'all'): ThreadItem[] {
  if (lines === 'all') return [];
  const drop = new Set(lines);
  return items.filter((item) => !drop.has(item.id));
}

export type WayBackFetch = (
  url: string,
  init: { method: 'POST'; headers: Record<string, string> },
) => Promise<{ ok: boolean; status: number }>;

export const wayBackUrl = (address: string): string => `${address.replace(/\/$/, '')}/companion/way-back`;

// Guard (a): talks directly to POST /companion/way-back with her two CF-Access headers.
export async function callWayBack(door: Door, fetchFn?: WayBackFetch): Promise<WayBackState> {
  if (!addressOk(door.address)) {
    return { status: 'error', detail: 'Her address is not valid.' };
  }
  const sendHttp: WayBackFetch = fetchFn ?? ((url, init) => fetch(url, init));
  try {
    const r = await sendHttp(wayBackUrl(door.address), {
      method: 'POST',
      headers: {
        'CF-Access-Client-Id': door.clientId,
        'CF-Access-Client-Secret': door.clientSecret,
      },
    });
    if (r.ok) return { status: 'ok', detail: 'Way back sent. Returning to the version before.' };
    if (r.status === 403) return { status: 'error', detail: 'Her door refused the way-back request.' };
    if (r.status === 404 || r.status === 501) return { status: 'error', detail: 'Way back is not ready on her server yet.' };
    return { status: 'error', detail: `Her server answered ${r.status}.` };
  } catch (e) {
    return { status: 'error', detail: `Could not reach her server: ${e instanceof Error ? e.message : String(e)}` };
  }
}
