// What he picks for her, out of Apple's own pickers (modules/media): a photo, the camera, a file. It becomes the thing that stands with his words until she has it (port.ts Given), and it lives in
// memory only. The phone has made a picture upright and small there, without the place where it was taken; a file comes as it is.
import type { NativeGives } from '../../modules/media/index.ts';
import { TOSS_MAX_BYTES } from '../jobs/toss.ts';
import { GIVES } from '../look/words.ts';
import type { Phone } from './port.ts';

// Her door takes 8 MiB in one go, and a file goes there as letters, four for each three of its bytes: so much of it fits, beside his words and its name. GIVES.not.big says it to him
export const MOST_BYTES = Math.floor((TOSS_MAX_BYTES - 16 * 1024) / 4) * 3;

// without the native part there is nothing to pick from, and the plus is not drawn
export function makePick(native?: Partial<NativeGives> | null): Phone['pick'] {
  if (!native?.pick) return undefined;
  return async (from) => {
    try {
      const r = await native.pick!(from, MOST_BYTES);
      if (r.canceled) return null;
      if ('why' in r) return { not: r.why };
      return { id: r.id, name: r.kind === 'picture' ? GIVES.photo : r.name, ...(r.small && { looks: `data:image/jpeg;base64,${r.small}` }), load: { kind: r.kind, body: r.base64, mime: r.mime, name: r.name } };
    } catch { return { not: 'unread' }; }
  };
}
