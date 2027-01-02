// What he picks for her, out of Apple's own pickers (modules/media): a photo, the camera, a file. It becomes the thing that stands with his words until she has it (port.ts Given), and it lives in
// memory only. The phone has made a picture upright and small there, without the place where it was taken; a file comes as it is.
import type { NativeGives, Picked } from '../../modules/media/index.ts';
import { base64ToBytes } from '../jobs/base64.ts';
import { TOSS_MAX_BYTES } from '../jobs/toss.ts';
import { GIVES } from '../look/words.ts';
import type { Given, NotGiven, Phone } from './port.ts';

// Her door takes 8 MiB in one go, and a file goes there as letters, four for each three of its bytes: so much of it fits, beside his words and its name. GIVES.not.big says it to him
export const MOST_BYTES = Math.floor((TOSS_MAX_BYTES - 16 * 1024) / 4) * 3;

// How high a picture is, for a width of 1. A JPEG says it in its first bytes, and the phone has turned it upright already; not said: undefined
export function highOf(jpeg: string): number | undefined {
  const b = base64ToBytes(jpeg.slice(0, 32_768)), two = (at: number) => (b[at] << 8) | b[at + 1];
  if (two(0) !== 0xffd8) return undefined;
  for (let at = 2; at + 8 < b.length && b[at] === 0xff; at += 2 + two(at + 2)) {
    const is = b[at + 1];
    if (is >= 0xc0 && is <= 0xcf && is !== 0xc4 && is !== 0xc8 && is !== 0xcc) return two(at + 5) && two(at + 7) ? two(at + 5) / two(at + 7) : undefined;   // the part of the file that says how large it is
  }
  return undefined;
}
const sized = (jpeg: string) => { const high = highOf(jpeg); return high ? { high } : null; };

// what the phone made ready, as it stands in his line. null: he took nothing
const given = (r: Picked): Given | NotGiven | null => (r.canceled ? null : 'why' in r ? { not: r.why }
  : { id: r.id, name: r.kind === 'picture' ? GIVES.photo : r.name, ...(r.small && { looks: `data:image/jpeg;base64,${r.small}` }), ...(r.kind === 'picture' && sized(r.base64)), load: { kind: r.kind, body: r.base64, mime: r.mime, name: r.name } });

// without the native part there is nothing to pick from, and the plus is not drawn
export function makePick(native?: Partial<NativeGives> | null): Phone['pick'] {
  if (!native?.pick) return undefined;
  return async (from) => { try { return given(await native.pick!(from, MOST_BYTES)); } catch { return { not: 'unread' }; } };
}

// What he sends here out of another app ("Copy to ..."): iOS opens this app with the address of a copy, and a picture or a file stands in his line as if he had picked it. links: the phone's own
// way to say so, once at the start and again while the app runs. An address that is no file is nobody's here
export function takes(native: Partial<NativeGives> | null | undefined, links: { first: () => Promise<string | null | undefined>; each: (f: (address: string) => void) => void }, give: (it: Given | NotGiven) => void): void {
  const has = async (address: string | null | undefined) => { if (!native?.take || !address?.startsWith('file:')) return; const it = await native.take(address, MOST_BYTES).then(given, () => ({ not: 'unread' as const })); if (it) give(it); };
  links.each((a) => { void has(a); }); void links.first().then(has, () => {});
}
