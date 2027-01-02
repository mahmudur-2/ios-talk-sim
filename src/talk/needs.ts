// The lines that the app needs from her server and that her contract does not have yet (docs/NEEDS-FROM-SERVER-new.md, lines 9
// to 13), as types. Wire shapes and one rule; door-stub.ts speaks them when it is started with `needs`.

// 9. the list of her live abilities: her first line on a line that has opened. A control shows only when her list names it,
//    except the way back: it is always at its place, announced or not (a broken release must not hide the one control that undoes it)
export const ALWAYS = ['way-back'] as const;
export const shown = (ability: string, live: readonly string[] | null) => (ALWAYS as readonly string[]).includes(ability) || !!live?.includes(ability);

export type TossKind = 'link' | 'picture' | 'ramble' | 'text' | 'file';
export type Toss = { key: string; kind: TossKind; from?: string; words?: string; body: string; name?: string; mime?: string; private?: true };   // POST /companion/toss; picture, file: base64
export type PushDevice = { platform: 'ios'; token: string };                                      // 14: POST/DELETE /companion/push
export type JobStatus = 'done' | 'failed';                                                        // 15: result of a toss job
export type HistoryLine = { id: string; who: 'his' | 'her'; text: string; at: number; model?: string };
export type Why = 'changed' | 'used' | 'late' | 'unknown';
export type Asked = 'yes' | 'ask' | 'no';                                                           // what he has said to the iPhone's question; ask: it has not asked him yet
export type Ring = { id: string; at: number; title: string; body: string; loud?: true };          // a reminder that is still ahead. at: its hour, in ms; title, body: what may stand on a locked phone; loud: he asked for an alarm

// phone -> her
export type NeedToHer =
  | { type: 'yes'; id: string; action: string; target: string; how: 'slide' | 'faceid' }   // 10: action and target as the card showed them
  | { type: 'no'; id: string }
  | { type: 'act'; n: number; on: string; does: string; with?: string }                    // his touch on a thing she holds; the same act with the same n counts once
  | { type: 'history'; before?: string; limit: number }                                    // 12
  | { type: 'dropped'; id: string }                                                        // 13: the phone has dropped what the wipe named
  | { type: 'unlocked' }                                                                   // he has unlocked the phone on which a talk began by her name, or by a press that left it locked: from here on this line is his own
  | { type: 'reminders'; rings: string[]; loud?: string[]; device?: string; shown?: string[]; may?: { rings: Asked; loud: Asked } };       // these his phone rings by itself (loud: as an alarm, through silent mode), and these it has shown him in the last day; may: what he lets it do (push/later.ts)

// her -> phone
export type NeedFromHer =
  | { type: 'hello'; abilities: string[] }                                                 // 9
  | { type: 'ask'; id: string; action: string; target: string; kind: string; until: number }   // 10: until: ms since 1970
  | { type: 'record'; id: string; held: boolean; why?: Why }                               // 10: her record of his yes
  | { type: 'late'; id: string; text: string }                                             // her answer that comes after its turn has ended
  | { type: 'history'; lines: HistoryLine[]; more: boolean }                               // 12: oldest first
  | { type: 'wipe'; id: string; lines: string[] | 'all' }                                  // 13
  | { type: 'job'; id: string; key?: string; status: JobStatus; lineId?: string; summary: string; at?: number }    // 15: job result back to the phone
  | { type: 'reminders'; all: Ring[]; adds?: true }                                        // all that are ahead, the next one first, and for ten minutes more each whose hour has come and that he does not know of yet; always the whole list. adds: only what was set just now on a locked phone; it comes to those that the phone has
  | { type: 'holds'; things: unknown[] };                                                  // what she holds, all of it, the newest first (shell/held.ts reads each one)

const WHYS: readonly Why[] = ['changed', 'used', 'late', 'unknown'];
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNonEmpty = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
const isFiniteNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function parseHistoryLine(v: unknown): HistoryLine | null {
  if (!isObj(v)) return null;
  if (!isNonEmpty(v.id)) return null;
  if (v.who !== 'his' && v.who !== 'her') return null;
  if (typeof v.text !== 'string') return null;
  if (!isFiniteNum(v.at)) return null;
  if (v.model !== undefined && typeof v.model !== 'string') return null;
  return {
    id: v.id,
    who: v.who,
    text: v.text,
    at: v.at,
    ...(v.model !== undefined ? { model: v.model } : {}),
  };
}

export function parseNeed(data: string): NeedFromHer | null {
  let j: unknown;
  try { j = JSON.parse(data); } catch { return null; }
  if (!isObj(j) || typeof j.type !== 'string') return null;
  switch (j.type) {
    case 'hello': {
      if (!Array.isArray(j.abilities) || !j.abilities.every((a) => typeof a === 'string')) return null;
      return { type: 'hello', abilities: j.abilities };
    }
    case 'ask': {
      if (!isNonEmpty(j.id) || typeof j.action !== 'string' || typeof j.target !== 'string' || typeof j.kind !== 'string' || !isFiniteNum(j.until)) {
        return null;
      }
      return { type: 'ask', id: j.id, action: j.action, target: j.target, kind: j.kind, until: j.until };
    }
    case 'reminders': {
      if (!Array.isArray(j.all)) return null;
      const all = j.all.flatMap((r: unknown): Ring[] => (isObj(r) && isNonEmpty(r.id) && isFiniteNum(r.at) && typeof r.title === 'string' && isNonEmpty(r.body) ? [{ id: r.id, at: r.at, title: r.title, body: r.body, ...(r.loud === true && { loud: true as const }) }] : []));
      return { type: 'reminders', all: all.slice(0, 30), ...(j.adds === true && { adds: true as const }) };      // an iPhone keeps 64 notices of an app and drops the rest
    }
    case 'record': {
      if (!isNonEmpty(j.id) || typeof j.held !== 'boolean') return null;
      if (j.why !== undefined && (typeof j.why !== 'string' || !(WHYS as readonly string[]).includes(j.why))) return null;
      return { type: 'record', id: j.id, held: j.held, ...(j.why !== undefined ? { why: j.why as Why } : {}) };
    }
    case 'late': {
      const id = typeof j.id === 'number' ? String(j.id) : j.id;
      const text = isNonEmpty(j.text) ? j.text : Array.isArray(j.sentences) ? j.sentences.filter(isNonEmpty).join(' ') : '';
      return isNonEmpty(id) && text.trim() ? { type: 'late', id, text } : null;
    }
    case 'history': {
      if (!Array.isArray(j.lines) || typeof j.more !== 'boolean') return null;
      const lines: HistoryLine[] = [];
      for (const raw of j.lines) {
        const parsed = parseHistoryLine(raw);
        if (!parsed) return null;
        lines.push(parsed);
      }
      return { type: 'history', lines, more: j.more };
    }
    case 'wipe': {
      if (!isNonEmpty(j.id)) return null;
      if (j.lines === 'all') return { type: 'wipe', id: j.id, lines: 'all' };
      if (!Array.isArray(j.lines) || !j.lines.every((id) => isNonEmpty(id))) return null;
      return { type: 'wipe', id: j.id, lines: j.lines };
    }
    case 'job': {
      if (!isNonEmpty(j.id) || (j.status !== 'done' && j.status !== 'failed') || typeof j.summary !== 'string') return null;
      if (j.key !== undefined && !isNonEmpty(j.key)) return null;
      if (j.lineId !== undefined && !isNonEmpty(j.lineId)) return null;
      if (j.at !== undefined && !isFiniteNum(j.at)) return null;
      return {
        type: 'job',
        id: j.id,
        ...(j.key !== undefined ? { key: j.key } : {}),
        status: j.status,
        ...(j.lineId !== undefined ? { lineId: j.lineId } : {}),
        summary: j.summary,
        ...(j.at !== undefined ? { at: j.at } : {}),
      };
    }
    case 'holds':
      return Array.isArray(j.things) ? { type: 'holds', things: j.things } : null;
    default:
      return null;
  }
}
