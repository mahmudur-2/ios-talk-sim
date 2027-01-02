// What he shows her in See: how large it stands there, and for how long. Pure, so a test can run it.
import { shows } from '../../../look/measures.ts';
import type { Now } from '../../her.ts';

// a picture whole, never cut: as wide as the page, and no higher than its part of the screen. high: for a width of 1
export function sizeOf(high: number, wide: number, screen: number): readonly [width: number, height: number] {
  const width = Math.min(wide, (screen * shows.large) / high);
  return [Math.round(width), Math.round(width * high)];
}
// she has had it for so long that it lies before her no more: when he comes back, the place begins anew. Never in the middle of a talk about it
export const isPast = (sees: Now['sees'], open: boolean, at: number) => sees?.stands === 'has' && !open && at - sees.at > shows.lastsMs;
