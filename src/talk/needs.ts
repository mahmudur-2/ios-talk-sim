// The lines that the app needs from her server and that her contract does not have yet (docs/NEEDS-FROM-SERVER-new.md, lines 9
// to 13), as types. Wire shapes and one rule; door-stub.ts speaks them when it is started with `needs`.

// 9. the list of her live abilities: her first line on a line that has opened. A control shows only when her list names it,
//    except the way back: it is always at its place, announced or not (a broken release must not hide the one control that undoes it)
export const ALWAYS = ['way-back'] as const;
export const shown = (ability: string, live: readonly string[] | null) => (ALWAYS as readonly string[]).includes(ability) || !!live?.includes(ability);

export type TossKind = 'link' | 'picture' | 'ramble' | 'text';
export type Toss = { key: string; kind: TossKind; from: string; words: string; body: string };   // POST /companion/toss; picture: base64
export type PushDevice = { platform: 'ios'; token: string };                                      // 14: POST/DELETE /companion/push
export type JobStatus = 'done' | 'failed';                                                        // 15: result of a toss job
export type HistoryLine = { id: string; who: 'his' | 'her'; text: string; at: number; model?: string };
export type Why = 'changed' | 'used' | 'late' | 'unknown';

// phone -> her
export type NeedToHer =
  | { type: 'yes'; id: string; action: string; target: string; how: 'slide' | 'faceid' }   // 10: action and target as the card showed them
  | { type: 'no'; id: string }
  | { type: 'history'; before?: string; limit: number }                                    // 12
  | { type: 'dropped'; id: string };                                                       // 13: the phone has dropped what the wipe named

// her -> phone
export type NeedFromHer =
  | { type: 'hello'; abilities: string[] }                                                 // 9
  | { type: 'ask'; id: string; action: string; target: string; kind: string; until: number }   // 10: until: ms since 1970
  | { type: 'record'; id: string; held: boolean; why?: Why }                               // 10: her record of his yes
  | { type: 'history'; lines: HistoryLine[]; more: boolean }                               // 12: oldest first
  | { type: 'wipe'; id: string; lines: string[] | 'all' }                                  // 13
  | { type: 'job'; id: string; status: JobStatus; lineId?: string; summary: string; at?: number };   // 15: job result back to the phone

const NEED_TYPES: readonly string[] = ['hello', 'ask', 'record', 'history', 'wipe', 'job'];
export function parseNeed(data: string): NeedFromHer | null {
  let j: unknown;
  try { j = JSON.parse(data); } catch { return null; }
  const type = typeof j === 'object' && j !== null ? (j as { type?: unknown }).type : null;
  return typeof type === 'string' && NEED_TYPES.includes(type) ? (j as NeedFromHer) : null;
}
