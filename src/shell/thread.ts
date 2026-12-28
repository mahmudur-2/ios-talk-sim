// The unified thread state helpers (slice 1, goal 1): combines history (row 12), live typed & spoken turns,
// wipe handling (row 13, guard (b): memory only, never written to disk), always-shown way-back (row 9, guard (a)),
// and 12-hour US Eastern timestamps via src/time/eastern.ts. Pure TypeScript, no React Native dependency.
import { shown } from '../talk/needs.ts';
import type { HistoryLine } from '../talk/needs.ts';
import { eastern } from '../time/eastern.ts';
import { addressOk } from './shell.ts';
import type { Door } from './shell.ts';

export const HISTORY_PAGE = 20;

export type TurnOrigin = 'history' | 'typed' | 'spoken' | 'job' | 'late';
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

export const isProvisionalLiveId = (id: string): boolean => /^(live|late)-\d+$/.test(id);

// her answer alone, at the end of the thread: she found no open line for it, wrote it down, and tells him at his next word. Its id is the number of
// his line with an a, and no line of his has that number
export function waitsToTell(items: readonly ThreadItem[]): boolean {
  const last = items.filter((i) => !isProvisionalLiveId(i.id) && !i.id.startsWith('job-')).at(-1), n = last?.who === 'her' ? /^(\d+)a$/.exec(last.id)?.[1] : undefined;
  return n !== undefined && !items.some((i) => i.id === n);
}

export function oldestHistoryId(items: readonly ThreadItem[]): string | undefined {
  return items.find((item) => !isProvisionalLiveId(item.id) && !item.id.startsWith('job-'))?.id;
}

// Merge server history lines (oldest first) into the in-memory thread without duplicates or wiped lines.
// - Live turns that already adopted server IDs merge cleanly by ID (preserving their origin).
// - Provisional `live-*` items are reconciled against incoming server history. On a fresh sync (`replaceProvisional`) they are
//   dropped once her history has reached their time (a late line of hers: only once it stands there, word for word); a turn still running, or one she has not written down yet, stays.
export function mergeHistory(
  current: readonly ThreadItem[],
  incoming: readonly HistoryLine[],
  wipedIds: ReadonlySet<string> = new Set(),
  opts: { replaceProvisional?: boolean; resetOnGap?: boolean } = {},
): ThreadItem[] {
  const serverMap = new Map<string, ThreadItem>();
  const provisional: ThreadItem[] = [];
  const localJobs: ThreadItem[] = [];

  for (const item of current) {
    if (wipedIds.has(item.id)) continue;
    if (isProvisionalLiveId(item.id)) {
      provisional.push(item);
    } else if (item.id.startsWith('job-')) {
      localJobs.push(item);
    } else {
      serverMap.set(item.id, item);
    }
  }

  const freshLines = incoming.filter((line) => !wipedIds.has(line.id));
  if (opts.resetOnGap && serverMap.size > 0 && freshLines.length > 0) {
    // On reconnect, if the newest page has zero overlap with cached older pages (>limit lines missed),
    // drop stale pre-gap history so oldestHistoryId starts at the new page and Load earlier fetches the gap cleanly.
    const overlaps = freshLines.some((line) => serverMap.has(line.id));
    if (!overlaps) serverMap.clear();
  }
  for (const line of freshLines) {
    const existing = serverMap.get(line.id);
    if (existing) {
      serverMap.set(line.id, {
        ...existing,
        who: line.who,
        text: line.text,
        at: line.at,
        pending: false,
        ...(line.model ? { model: line.model } : {}),
      });
    } else {
      serverMap.set(line.id, {
        id: line.id,
        who: line.who,
        text: line.text,
        at: line.at,
        origin: 'history',
        ...(line.model ? { model: line.model } : {}),
      });
    }
  }

  let keptProvisional: ThreadItem[];
  if (opts.replaceProvisional) {
    const newest = Math.max(-Infinity, ...incoming.map((line) => line.at));
    const told = (item: ThreadItem) => freshLines.some((line) => line.who === item.who && line.text.trim() === item.text.trim());
    keptProvisional = provisional.filter((item) => item.pending === true || (item.origin === 'late' && !told(item)) || (item.at > newest && !told(item)));
  } else {
    const usedIncoming = new Set<number>();
    keptProvisional = provisional.filter((item) => {
      if (item.pending) return true;
      const idx = freshLines.findIndex(
        (line, k) => !usedIncoming.has(k) && line.who === item.who && line.text.trim() === item.text.trim(),
      );
      if (idx >= 0) {
        usedIncoming.add(idx);
        return false;
      }
      return true;
    });
  }

  const late = keptProvisional.filter((item) => item.origin === 'late');   // in its place by its time, not behind what came after it
  keptProvisional = keptProvisional.filter((item) => item.origin !== 'late');
  const orderedServer = [...serverMap.values(), ...late].sort((a, b) => {
    if (a.at !== b.at) return a.at - b.at;
    return a.id.localeCompare(b.id, undefined, { numeric: true });
  });

  const seen = new Set<string>();
  const out: ThreadItem[] = [];
  for (const item of [...orderedServer, ...keptProvisional, ...localJobs]) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
  }
  return out;
}

// Guard (b): drop wiped lines immediately from the in-memory thread (including paired `job-*` bubbles of wiped job results).
export function applyWipe(items: readonly ThreadItem[], lines: readonly string[] | 'all'): ThreadItem[] {
  if (lines === 'all') return [];
  const drop = new Set(lines);
  const droppedJobIds = new Set<string>();
  for (const item of items) {
    if (drop.has(item.id) && item.jobId) droppedJobIds.add(item.jobId);
  }
  return items.filter((item) => !drop.has(item.id) && !(item.jobId !== undefined && droppedJobIds.has(item.jobId)));
}

// Auto-scroll to bottom only on initial load or when a new message is appended at the tail,
// or when the last one grows (her answer comes sentence by sentence), never when "Load earlier" prepends older history, wipes items, or adopts a server ID in place.
export function shouldScrollToEnd(
  prevItems: readonly ThreadItem[],
  nextItems: readonly ThreadItem[],
): boolean {
  if (nextItems.length === 0) return false;
  if (prevItems.length === 0) return true;
  const prevLast = prevItems[prevItems.length - 1];
  const nextLast = nextItems[nextItems.length - 1];
  if (prevLast.id === nextLast.id) return nextLast.text.length > prevLast.text.length;   // she still writes
  const prevIds = new Set(prevItems.map((i) => i.id));
  if (prevIds.has(nextLast.id)) return false;
  if (
    prevItems.length === nextItems.length &&
    prevLast.who === nextLast.who &&
    prevLast.text === nextLast.text
  ) {
    return false;
  }
  return true;
}

export type WayBackFetch = (
  url: string,
  init: { method: 'POST'; headers: Record<string, string> },
) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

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
    // a gate may lead a wrong key to its login page, a phone follows it there, and that page answers too: only home's own yes is one
    const yes = r.ok && ((await r.json().catch(() => null)) as { ok?: unknown } | null)?.ok === true;
    if (yes) return { status: 'ok', detail: 'Way back sent. Returning to the version before.' };
    if (r.status === 409) return { status: 'error', detail: 'She is going back already, or there is no version before this one.' };
    if (r.ok || r.status === 401 || r.status === 403) return { status: 'error', detail: 'Her door refused the way-back request.' };
    if (r.status === 404 || r.status === 501) return { status: 'error', detail: 'Way back is not ready on her server yet.' };
    return { status: 'error', detail: `Her server answered ${r.status}.` };
  } catch (e) {
    return { status: 'error', detail: `Could not reach her server: ${e instanceof Error ? e.message : String(e)}` };
  }
}
